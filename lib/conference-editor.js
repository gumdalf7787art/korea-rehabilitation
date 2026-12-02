import "server-only";
import { normalizeNoticeBlocks, noticePlainText } from "@gumdalf7787art/website-writing-module/content";
import { conferenceCategoryLimit, conferenceFields, conferenceImageCount, unlimitedConferenceCapacity } from "./conference-registration";
import { fields, timestamp } from "./portal";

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

export async function saveConference(form, db, files) {
  const title = fields(form, "title"),
    smsTemplate = fields(form, "sms_template");
  const start = isoKST(fields(form, "start"));
  const end = isoKST(fields(form, "end"));
  const openInput = fields(form, "open");
  const closeInput = fields(form, "close");
  if (!start || !end) return { error: "행사 시작과 종료 날짜·시간을 선택해 주세요." };
  const now = timestamp();
  const close = closeInput ? isoKST(closeInput) : end;
  const open = openInput ? isoKST(openInput)
    : close && new Date(Math.min(Date.parse(now), Date.parse(close) - 1000)).toISOString();
  if (
    !title ||
    title.length > 180 ||
    smsTemplate.length > 1000 ||
    end <= start ||
    !open ||
    !close ||
    close <= open ||
    close > end
  )
    return { error: "학술대회명, 날짜 순서 및 문자 길이를 확인해 주세요." };
  let settings, blocks;
  try {
    settings = eventSettings(fields(form, "registration_settings"));
    settings.registrationPeriod = { start: Boolean(openInput), end: Boolean(closeInput) };
    settings.allowGuests = true;
    const input = JSON.parse(fields(form, "blocks"));
    const empty = Array.isArray(input) && input.every((block) =>
      block?.type === "paragraph" && !block.text && (!block.runs || block.runs.every(({ text }) => !text)));
    blocks = empty ? [] : normalizeNoticeBlocks(input);
  } catch (error) {
    return { error: error instanceof SyntaxError || error instanceof TypeError ? "행사 내용과 등록 설정을 확인해 주세요." : error.message };
  }
  const images = [...new Set(blocks.filter(({ type }) => type === "image").map(({ key }) => key))];
  if (images.length > conferenceImageCount) return { error: "이미지는 행사당 최대 20개까지 첨부할 수 있습니다." };
  for (let index = 0; index < images.length; index += 4) {
    const objects = await Promise.all(images.slice(index, index + 4).map((key) => files.head("conference-media/" + key)));
    if (objects.some((object) => !object)) {
      return { error: "저장소에서 찾지 못한 이미지가 있습니다. 첨부 이미지를 다시 올려 주세요." };
    }
  }
  const mode = fields(form, "mode");
  const eid = mode === "edit" ? fields(form, "event_id") : fields(form, "request_id");
  const values = [
    title,
    noticePlainText(blocks).join("\n\n"),
    start,
    end,
    open,
    close,
    Math.min(...settings.categories.map(({ fee }) => fee)),
    now,
    JSON.stringify(blocks),
    JSON.stringify(settings),
    smsTemplate,
  ];
  const insertImages = db.prepare(
    "INSERT INTO conference_media(event_id,image_key) SELECT e.id,j.value FROM events e, json_each(?) j WHERE e.id=? AND e.updated_at=? ON CONFLICT(event_id,image_key) DO NOTHING",
  ).bind(JSON.stringify(images), eid, now);
  if (mode === "edit") {
    const [change] = await db.batch([
      db.prepare(
        "UPDATE events SET title=?,description=?,starts_at=?,ends_at=?,opens_at=?,closes_at=?,fee=?,updated_at=?,published=1,content_blocks=?,registration_settings=?,sms_template=? WHERE id=? AND updated_at=? AND is_test=0",
      ).bind(...values, eid, fields(form, "version")),
      db.prepare("DELETE FROM conference_media WHERE event_id=? AND EXISTS(SELECT 1 FROM events WHERE id=? AND updated_at=?)").bind(eid, eid, now),
      insertImages,
      db.prepare(
        `UPDATE registrations SET status='registered' WHERE id IN (SELECT r.id FROM registrations r JOIN events e ON e.id=r.event_id WHERE r.event_id=? AND r.status='waiting' AND e.published=1 AND e.closes_at>? AND e.updated_at=? ORDER BY r.created_at,r.id LIMIT (SELECT MAX(0,capacity-(SELECT COUNT(*) FROM registrations WHERE event_id=? AND status='registered')) FROM events WHERE id=?))`,
      ).bind(eid, now, now, eid, eid),
    ]);
    if (!change.meta.changes) return { error: "이미 수정된 행사입니다. 최신 내용을 확인한 뒤 다시 저장해 주세요." };
  } else {
    await db.batch([
      db.prepare(
        "INSERT INTO events(id,title,description,starts_at,ends_at,opens_at,closes_at,fee,updated_at,content_blocks,registration_settings,sms_template,location,capacity,published) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,'',?,1) ON CONFLICT(id) DO NOTHING",
      ).bind(eid, ...values, unlimitedConferenceCapacity),
      insertImages,
    ]);
  }
  return { saved: true };
}
