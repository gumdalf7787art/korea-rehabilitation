import { barobillSettings, checkBarobillBank, checkBarobillSms } from "../../../../../lib/barobill";
import { currentMember, portalEnv } from "../../../../../lib/portal";
import { barobillSyncStatus } from "../../../../../lib/barobill-sync";

const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  if ((await currentMember())?.role !== "staff") {
    return Response.json({ error: "관리자 권한이 필요합니다." }, { status: 403, headers });
  }

  const env = await portalEnv();
  const settings = barobillSettings(env);
  const [bank, sms, sync] = await Promise.allSettled([checkBarobillBank(settings), checkBarobillSms(settings), barobillSyncStatus(env.DB)]);
  return Response.json({
    mode: settings?.mode ?? null,
    bank: bank.status === "fulfilled" ? bank.value : { status: "error" },
    sms: sms.status === "fulfilled" ? sms.value : { status: "error" },
    sync: sync.status === "fulfilled" ? sync.value : null,
  }, { headers });
}
