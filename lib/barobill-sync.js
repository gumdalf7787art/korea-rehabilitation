import { bankDay, bankTransactions, barobillSettings } from "./barobill.js";

const dayMs = 86400000;

async function storePage(db, accountKey, rows, startedAt, now) {
  const insert = db.prepare(`INSERT INTO barobill_transactions
    (account_key,reference,occurred_at,collected_at,payment_year,remark,payer_name,deposit,withdrawal,purpose,status)
    VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(account_key,reference) DO UPDATE SET remark=excluded.remark
    WHERE barobill_transactions.remark<>excluded.remark`);
  if (!rows.length) return;
  await db.batch(rows.map(row => {
    const status = !row.deposit || row.withdraw ? "recorded"
      : !row.hasTime || row.occurred > now ? "review"
      : row.occurred < startedAt ? "historical" : "pending";
    return insert.bind(accountKey, row.ref, row.occurred, now, row.year, row.remark,
      row.name, row.deposit, row.withdraw, row.purpose, status);
  }));
}

export async function syncBarobill(env) {
  const db = env.DB, now = new Date(), stamp = now.toISOString();
  await db.prepare("INSERT INTO barobill_sync(id,started_at) VALUES(1,?) ON CONFLICT(id) DO NOTHING").bind(stamp).run();
  const state = await db.prepare("SELECT started_at,last_success_at FROM barobill_sync WHERE id=1").first();
  await db.prepare("UPDATE barobill_sync SET last_attempt_at=?,status='running' WHERE id=1").bind(stamp).run();
  try {
    const settings = barobillSettings(env);
    if (!settings || !/^\d{8,20}$/.test(settings.account)) throw new Error("Barobill bank configuration missing");
    const accountKey = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(settings.account))),
      byte => byte.toString(16).padStart(2, "0")).join("");
    const cursor = new Date(state.last_success_at || state.started_at).getTime();
    const lastDay = Math.min(now.getTime(), cursor + 3 * dayMs);
    const firstDate = Date.parse(bankDay(new Date(cursor))) - dayMs;
    const lastDate = Date.parse(bankDay(new Date(lastDay)));
    for (let day = firstDate; day <= lastDate; day += dayMs) {
      for await (const rows of bankTransactions(settings, new Date(day).toISOString().slice(0, 10))) {
        await storePage(db, accountKey, rows, state.started_at, stamp);
      }
    }
    await db.prepare("UPDATE barobill_sync SET last_success_at=?,status='ok' WHERE id=1 AND last_attempt_at=?")
      .bind(new Date(lastDay).toISOString(), stamp).run();
  } catch (error) {
    await db.prepare("UPDATE barobill_sync SET status='error' WHERE id=1 AND last_attempt_at=?").bind(stamp).run();
    throw error;
  }
}

export async function barobillSyncStatus(db) {
  const [state, totals, latest] = await db.batch([
    db.prepare("SELECT last_attempt_at,last_success_at,status FROM barobill_sync WHERE id=1"),
    db.prepare("SELECT status,count(*) AS count FROM barobill_transactions GROUP BY status"),
    db.prepare(`SELECT occurred_at,remark,deposit,withdrawal,status FROM barobill_transactions
      ORDER BY occurred_at DESC LIMIT 30`),
  ]);
  return { state: state.results[0] || null,
    counts: Object.fromEntries(totals.results.map(row => [row.status, row.count])), rows: latest.results };
}
