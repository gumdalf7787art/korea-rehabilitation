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
import { managementUrl } from "./management-url";
import { normalizeNoticeBlocks, noticePlainText } from "@gumdalf7787art/website-writing-module/content";
import { conferenceCategoryLimit, conferenceFields, conferenceImageCount } from "../../lib/conference-registration";
const back = managementUrl;
const finish = (tab, ok) => withNote(back(tab), ok ? "saved" : "unavailable");
export async function confirmMemberDues(form) {
  const staff = await requireStaff(),
    { DB } = await portalEnv(),
    member = fields(form, "member"),
    year = Number(fields(form, "year")),
    amount = Number(fields(form, "amount"));
  if (
    !member ||
    !Number.isInteger(year) ||
    year < 2000 ||
    year > koreaYear() + 1 ||
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    amount > 99999999
  )
    withNote(back("members"), "invalid");
  const now = timestamp();
  const [payment] = await DB.batch([
    DB.prepare(
      `INSERT INTO dues(id,member_id,year,amount,paid_at,confirmed_at,confirmed_by) SELECT ?,id,?,?,?,?,? FROM members WHERE id=? AND withdrawn_at IS NULL
       ON CONFLICT(member_id,year) DO UPDATE SET id=excluded.id,amount=excluded.amount,paid_at=excluded.paid_at,
       confirmed_at=excluded.confirmed_at,confirmed_by=excluded.confirmed_by,is_test=0 WHERE dues.is_test=1`,
    ).bind(id(), year, amount, now, now, staff.id, member),
    DB.prepare(
      "UPDATE members SET approved_at=COALESCE(approved_at,?) WHERE id=? AND withdrawn_at IS NULL AND (membership_type IS NULL OR membership_type='regular') AND EXISTS(SELECT 1 FROM dues WHERE member_id=? AND year=? AND is_test=0)",
    ).bind(now, member, member, year),
  ]);
  finish("members", payment.meta.changes);
}
function isoKST(v) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return null;
  const d = new Date(v + ":00+09:00");
  return Number.isFinite(d.valueOf()) ? d.toISOString() : null;
}
function eventSettings(raw) {
  const settings = JSON.parse(raw);
  if (!["free", "paid"].includes(settings.kind) || !Array.isArray(settings.categories) ||
      !settings.categories.length || settings.categories.length > conferenceCategoryLimit) {
    throw new Error("행사 종류와 등록 구분을 확인해 주세요.");
  }
  const applicantFields = {};
  for (const { key } of conferenceFields) {
    const mode = settings.fields?.[key];
    if (!["off", "optional", "required"].includes(mode)) throw new Error("신청자 입력 항목을 확인해 주세요.");
    applicantFields[key] = mode;
  }
  const used = new Set();
  const categories = settings.categories.map((row) => {
    const label = typeof row?.label === "string" ? row.label.trim() : "";
    const fee = settings.kind === "free" ? 0 : Number(row?.fee);
    if (!label || label.length > 60 || used.has(label.toLowerCase()) ||
        !Number.isSafeInteger(fee) || fee < 0 || fee > 99999999 ||
        (settings.kind === "paid" && (row?.fee === "" || row?.fee == null))) {
      throw new Error("등록 구분 이름은 서로 달라야 하며 등록비는 0원 이상의 정수여야 합니다.");
    }
    used.add(label.toLowerCase());
    return { label, fee };
  });
  if (settings.kind === "paid" && !categories.some(({ fee }) => fee > 0)) {
    throw new Error("유료 행사는 등록비가 있는 구분을 한 개 이상 설정해 주세요.");
  }
  return { kind: settings.kind, fields: applicantFields, categories };
}

export async function saveEvent(_previous, form) {
  await requireStaff();
  const title = fields(form, "title"),
    location = fields(form, "location"),
    capacity = Number(fields(form, "capacity")),
    smsTemplate = fields(form, "sms_template");
  const [start, end, open, close] = ["start", "end", "open", "close"].map((k) =>
    isoKST(fields(form, k)),
  );
  const priorityInput = fields(form, "priority"),
    priority = priorityInput ? isoKST(priorityInput) : null;
  if (priorityInput && (!priority || !open || priority >= open))
    return { error: "정회원 우선등록은 사전등록 시작보다 앞서야 합니다." };
  if (
    !title ||
    title.length > 180 ||
    !location ||
    location.length > 180 ||
    smsTemplate.length > 1000 ||
    !start ||
    !end ||
    !open ||
    !close ||
    end <= start ||
    close <= open ||
    close > end ||
    !Number.isSafeInteger(capacity) ||
    capacity < 1 ||
    capacity > 100000
  )
    return { error: "학술대회명, 장소, 날짜 순서, 정원 및 문자 길이를 확인해 주세요." };
  let settings, blocks;
  try {
    settings = eventSettings(fields(form, "registration_settings"));
    const input = JSON.parse(fields(form, "blocks"));
    const empty = Array.isArray(input) && input.every((block) =>
      block?.type === "paragraph" && !block.text && (!block.runs || block.runs.every(({ text }) => !text)));
    blocks = empty ? [] : normalizeNoticeBlocks(input);
  } catch (error) {
    return { error: error instanceof SyntaxError || error instanceof TypeError ? "행사 내용과 등록 설정을 확인해 주세요." : error.message };
  }
  const images = [...new Set(blocks.filter(({ type }) => type === "image").map(({ key }) => key))];
  const { DB, FILES } = await portalEnv();
  if (images.length > conferenceImageCount) return { error: "이미지는 행사당 최대 20개까지 첨부할 수 있습니다." };
  if (images.length && (await Promise.all(images.map((key) => FILES.head("conference-media/" + key)))).some((object) => !object)) {
    return { error: "저장소에서 찾지 못한 이미지가 있습니다. 첨부 이미지를 다시 올려 주세요." };
  }
  const now = timestamp();
  const mode = fields(form, "mode");
  const eid = mode === "edit" ? fields(form, "event_id") : id();
  const published = Number(form.has("publish"));
  const values = [
    title,
    noticePlainText(blocks).join("\n\n"),
    location,
    start,
    end,
    open,
    close,
    capacity,
    Number(form.has("members_only")),
    Math.min(...settings.categories.map(({ fee }) => fee)),
    now,
    priority,
    published,
    JSON.stringify(blocks),
    JSON.stringify(settings),
    smsTemplate,
  ];
  const insertImages = DB.prepare(
    "INSERT INTO conference_media(event_id,image_key) SELECT e.id,j.value FROM events e, json_each(?) j WHERE e.id=? AND e.updated_at=?",
  ).bind(JSON.stringify(images), eid, now);
  if (mode === "edit") {
    const [change] = await DB.batch([
      DB.prepare(
        "UPDATE events SET title=?,description=?,location=?,starts_at=?,ends_at=?,opens_at=?,closes_at=?,capacity=?,members_only=?,fee=?,updated_at=?,priority_opens_at=?,published=?,content_blocks=?,registration_settings=?,sms_template=? WHERE id=? AND updated_at=? AND is_test=0 AND ?>=(SELECT COUNT(*) FROM registrations WHERE event_id=? AND status='registered')",
      ).bind(...values, eid, fields(form, "version"), capacity, eid),
      DB.prepare("DELETE FROM conference_media WHERE event_id=? AND EXISTS(SELECT 1 FROM events WHERE id=? AND updated_at=?)").bind(eid, eid, now),
      insertImages,
      DB.prepare(
        `UPDATE registrations SET status='registered' WHERE id IN (SELECT r.id FROM registrations r JOIN events e ON e.id=r.event_id WHERE r.event_id=? AND r.status='waiting' AND e.published=1 AND e.closes_at>? AND e.updated_at=? ORDER BY r.created_at,r.id LIMIT (SELECT MAX(0,capacity-(SELECT COUNT(*) FROM registrations WHERE event_id=? AND status='registered')) FROM events WHERE id=?))`,
      ).bind(eid, now, now, eid, eid),
    ]);
    if (!change.meta.changes) return { error: "이미 수정된 행사이거나 정원이 기존 신청 인원보다 적습니다." };
  } else {
    await DB.batch([
      DB.prepare(
        "INSERT INTO events(id,title,description,location,starts_at,ends_at,opens_at,closes_at,capacity,members_only,fee,updated_at,priority_opens_at,published,content_blocks,registration_settings,sms_template) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
      ).bind(eid, ...values),
      insertImages,
    ]);
  }
  finish("events", true);
}
export async function confirmRegistration(form) {
  await requireStaff();
  const { DB } = await portalEnv(),
    reg = fields(form, "registration"),
    type = fields(form, "type");
  if (!["paid", "attended"].includes(type)) withNote(back("events"), "invalid");
  const stmt =
    type === "paid"
      ? "UPDATE registrations SET paid_at=? WHERE id=? AND status='registered' AND fee>0 AND paid_at IS NULL"
      : "UPDATE registrations SET attended_at=? WHERE id=? AND status='registered' AND attended_at IS NULL AND EXISTS(SELECT 1 FROM events WHERE id=registrations.event_id AND starts_at<=?)";
  const now = timestamp(),
    args = type === "paid" ? [now, reg] : [now, reg, now];
  finish(
    "events",
    (
      await DB.prepare(stmt)
        .bind(...args)
        .run()
    ).meta.changes,
  );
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
