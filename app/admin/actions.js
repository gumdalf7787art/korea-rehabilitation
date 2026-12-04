"use server";

import {
  fields,
  id,
  koreaYear,
  portalEnv,
  requireStaff,
  timestamp,
  withNote,
} from "../../lib/portal";
import { sendTicketSms } from "../../lib/conference-qr-sms";
import { memberReportYear } from "../../lib/member-management";
import { conferenceTrendFilters, managementUrl } from "./management-url";
const back = managementUrl;
const finish = (tab, ok) => withNote(back(tab), ok ? "saved" : "unavailable");
export async function confirmMemberDues(form) {
  const staff = await requireStaff(),
    { DB } = await portalEnv(),
    member = fields(form, "member"),
    year = Number(fields(form, "year")),
    amount = Number(fields(form, "amount"));
  const list = fields(form, "list");
  const page = Math.min(100000, Math.max(1, parseInt(fields(form, "p"), 10) || 1));
  const query = fields(form, "q").slice(0, 120);
  const destination = back("members", ["all", "paid"].includes(list) ? {
    list, year: memberReportYear(fields(form, "reportYear")),
    ...(query && { q: query }), ...(page > 1 && { p: page }),
  } : {});
  if (
    !member ||
    !Number.isInteger(year) ||
    year < 2000 ||
    year > koreaYear() + 1 ||
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    amount > 99999999
  )
    withNote(destination, "invalid");
  const now = timestamp();
  const [payment] = await DB.batch([
    DB.prepare(
      `INSERT INTO dues(id,member_id,year,amount,paid_at,confirmed_at,confirmed_by) SELECT ?1,id,?2,?3,?4,?5,?6 FROM members WHERE id=?7 AND withdrawn_at IS NULL
       AND NOT EXISTS(SELECT 1 FROM bank_confirmed_dues WHERE member_id=?7 AND year=?2)
       ON CONFLICT(member_id,year) DO UPDATE SET id=excluded.id,amount=excluded.amount,paid_at=excluded.paid_at,
       confirmed_at=excluded.confirmed_at,confirmed_by=excluded.confirmed_by,is_test=0 WHERE dues.is_test=1`,
    ).bind(id(), year, amount, now, now, staff.id, member),
    DB.prepare(
      "UPDATE members SET approved_at=COALESCE(approved_at,?) WHERE id=? AND withdrawn_at IS NULL AND (membership_type IS NULL OR membership_type='regular') AND EXISTS(SELECT 1 FROM member_dues_records WHERE member_id=? AND year=? AND is_test=0)",
    ).bind(now, member, member, year),
  ]);
  withNote(destination, payment.meta.changes ? "saved" : "unavailable");
}
export async function confirmRegistration(form) {
  await requireStaff();
  const { DB } = await portalEnv(),
    reg = fields(form, "registration"),
    type = fields(form, "type"),
    conference = fields(form, "conference"),
    filter = fields(form, "filter"),
    query = fields(form, "q").slice(0, 120),
    page = Math.min(100000, Math.max(1, parseInt(fields(form, "p"), 10) || 1));
  const destination = back("events", conference ? { conference, pane: "roster",
    ...(filter === "unpaid" && { filter }), ...(query && { q: query }), ...(page > 1 && { p: page }),
    ...conferenceTrendFilters({ trendYears: fields(form, "trendYears"), trendSeason: fields(form, "trendSeason") }),
  } : {});
  if (type === "ticket" && conference) withNote(destination, await sendTicketSms(await portalEnv(), reg, conference));
  if (!conference || !["paid", "attended"].includes(type)) withNote(destination, "invalid");
  const stmt =
    type === "paid"
      ? "UPDATE registrations SET paid_at=? WHERE id=? AND event_id=? AND status='registered' AND fee>0 AND paid_at IS NULL"
      : "UPDATE registrations SET attended_at=? WHERE id=? AND event_id=? AND status='registered' AND qr_token IS NOT NULL AND attended_at IS NULL AND EXISTS(SELECT 1 FROM events WHERE id=registrations.event_id AND starts_at<=?)";
  const now = timestamp(),
    args = type === "paid" ? [now, reg, conference] : [now.slice(0,16)+":00.000Z", reg, conference, now];
  const { meta } = await DB.prepare(stmt).bind(...args).run();
  if (type === "paid" && meta.changes) withNote(destination, await sendTicketSms(await portalEnv(), reg, conference));
  withNote(destination, meta.changes ? "saved" : "unavailable");
}
export async function respond(form) {
  const staff = await requireStaff(),
    { DB } = await portalEnv(),
    qid = fields(form, "id"),
    answer = fields(form, "response"),
    status = fields(form, "status");
  const board = fields(form, "boardFilter");
  const destination = back("consult", ["qa", "insurance"].includes(board) ? { board } : {});
  if (
    !["확인 중", "답변 완료"].includes(status) ||
    answer.length > 5000 ||
    (status === "답변 완료" && !answer)
  )
    withNote(destination, "invalid");
  const result = await DB.prepare(
    "UPDATE consultations SET response=?,status=?,answered_by=?,updated_at=? WHERE id=?",
  )
    .bind(answer, status, staff.id, timestamp(), qid)
    .run();
  withNote(destination, result.meta.changes ? "saved" : "missing");
}

export async function toggleFile(form) {
  await requireStaff();
  const { DB } = await portalEnv();
  const kind = fields(form, "kindFilter");
  const result = await DB.prepare("UPDATE files SET hidden=? WHERE id=?")
    .bind(Number(!form.has("show")), fields(form, "id")).run();
  withNote(back("files", kind === "lecture" ? { kind } : {}), result.meta.changes ? "saved" : "missing");
}
const types = {
  pdf: "application/pdf",
  mp4: "video/mp4",
  webm: "video/webm",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  hwp: "application/octet-stream",
  hwpx: "application/octet-stream",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
};
export async function upload(form) {
  await requireStaff();
  const destination = back("files", fields(form, "kindFilter") === "lecture" ? { kind: "lecture" } : {});
  const { DB, FILES } = await portalEnv(),
    file = form.get("file"),
    existing = fields(form, "object"),
    name = fields(form, "name"),
    description = fields(form, "description"),
    topic = fields(form, "topic"),
    speaker = fields(form, "speaker"),
    eventId = fields(form, "event"),
    access = fields(form, "access"),
    kind = fields(form, "kind");
  const input = file && typeof file === "object" && file.size > 0 ? file : null;
  const filename = input?.name || existing,
    ext = filename.split(".").pop().toLowerCase(),
    mime = Object.hasOwn(types, ext) ? types[ext] : null;
  if (
    !name ||
    name.length > 180 ||
    description.length > 2000 ||
    topic.length > 120 ||
    speaker.length > 120 ||
    !mime ||
    !["public", "member"].includes(access) ||
    !["lecture", "insurance", "form", "other"].includes(kind) ||
    (!input && !existing) ||
    (input && existing) ||
    input?.size > 10 * 1024 * 1024 ||
    (existing && !/^incoming\/[A-Za-z0-9_./-]{1,250}$/.test(existing))
  )
    withNote(destination, "file");
  if (
    eventId &&
    !(await DB.prepare("SELECT id FROM events WHERE id=?")
      .bind(eventId)
      .first())
  )
    withNote(destination, "invalid");
  const fid = id(),
    key = input ? "uploads/" + fid + "." + ext : existing;
  if (
    existing &&
    ((await DB.prepare("SELECT id FROM files WHERE object_key=?")
      .bind(key)
      .first()) ||
      !(await FILES.head(key)))
  )
    withNote(destination, "file");
  let put = false;
  try {
    if (input) {
      await FILES.put(key, await input.arrayBuffer(), {
        httpMetadata: { contentType: mime },
      });
      put = true;
    }
    await DB.prepare(
      "INSERT INTO files(id,object_key,name,description,topic,speaker,event_id,access,kind,mime,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
    )
      .bind(
        fid,
        key,
        name,
        description,
        topic,
        speaker,
        eventId || null,
        access,
        kind,
        mime,
        timestamp(),
      )
      .run();
  } catch {
    if (put) await FILES.delete(key);
    withNote(destination, "storage");
  }
  withNote(destination, "saved");
}
