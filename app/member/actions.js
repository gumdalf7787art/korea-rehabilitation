"use server";

import { cookies, headers } from "next/headers";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { isSignupEmail, isSignupPassword, isSignupUsername, signupConsentVersion, signupProfessions, signupSpecialties } from "../../lib/member-consent";
import { conferenceApplicantFields, conferenceFields, isConferencePhone, normalizeConferencePhone, readConferenceSettings } from "../../lib/conference-registration";
import { guestRegistrationIdPattern, rememberGuestRegistration } from "../../lib/conference-confirmation";
import {
  allowedAttempt,
  checkPassword,
  createSession,
  currentMember,
  digest,
  fields,
  hashPassword,
  id,
  portalEnv,
  qualified,
  requireMember,
  safeNext,
  sessionCookie,
  timestamp,
  withNote,
} from "../../lib/portal";

export async function checkUsernameAvailability(value) {
  if (typeof value !== "string" || !isSignupUsername(value.trim())) return "invalid";
  const { DB } = await portalEnv();
  const ip = (await headers()).get("cf-connecting-ip") || "local";
  if (!(await allowedAttempt(DB, "signup-username", ip, 40))) return "rate";
  const account = await DB.prepare("SELECT 1 FROM members WHERE username=?").bind(value.trim().toLowerCase()).first();
  return account ? "taken" : "available";
}

export async function join(form) {
  if (form.get("consent_version") !== signupConsentVersion)
    withNote("/member/join", "consentChanged");
  const name = fields(form, "name"),
    username = fields(form, "username").toLowerCase(),
    email = fields(form, "email").toLowerCase(),
    nickname = fields(form, "nickname"),
    organization = fields(form, "organization"),
    hospitalAddress = fields(form, "hospital_address"),
    medicalSchool = fields(form, "medical_school"),
    trainingHospital = fields(form, "training_hospital");
  const license = fields(form, "license");
  const isPhysician = Boolean(license);
  const profession = isPhysician ? fields(form, "profession") : "non_physician";
  const memberType = Object.hasOwn(signupProfessions, profession) ? signupProfessions[profession].memberType : null;
  const specialty = memberType === "associate" ? fields(form, "specialty") : "";
  const specialist = isPhysician ? fields(form, "specialist_number") : "";
  const emailOptIn = form.get("email_opt_in") === "agree";
  const smsOptIn = form.get("sms_opt_in") === "agree";
  const phone = fields(form, "mobile_phone").replace(/[ -]/g, "");
  const password = String(form.get("password") ?? "");
  if (
    !name ||
    name.length > 50 ||
    !nickname ||
    nickname.length > 30 ||
    organization.length > 120 ||
    hospitalAddress.length > 240 ||
    medicalSchool.length > 120 ||
    trainingHospital.length > 120 ||
    !isSignupEmail(email) ||
    !isSignupPassword(password) ||
    form.get("terms_consent") !== "agree" ||
    form.get("privacy_consent") !== "agree"
  )
    withNote("/member/join", "invalid");
  if (!isSignupUsername(username)) withNote("/member/join", "usernameInvalid");
  if (password !== form.get("password_confirmation"))
    withNote("/member/join", "passwordMismatch");
  if (!memberType || (isPhysician && memberType === "general"))
    withNote("/member/join", "memberTypeRequired");
  if ((profession === "other_specialist" || specialty) && !signupSpecialties.includes(specialty))
    withNote("/member/join", "specialtyRequired");
  if ((isPhysician && !/^\d{1,10}$/.test(license)) ||
    ((memberType === "regular" || specialist) && !/^\d{1,20}$/.test(specialist)))
    withNote("/member/join", "licenseRequired");
  if (!/^01[016789]\d{7,8}$/.test(phone))
    withNote("/member/join", "phoneRequired");
  const { DB } = await portalEnv();
  const ip = (await headers()).get("cf-connecting-ip") || "local";
  if (!(await allowedAttempt(DB, "signup", ip, 20)))
    withNote("/member/join", "rate");
  const memberId = id(),
    now = timestamp();
  // The legacy license column is non-null and unique, including for non-physicians.
  const licenseKey = isPhysician ? license : `unlicensed:${memberId}`;
  const result = await DB.prepare(
    `INSERT INTO members(id,email,name,organization,license_number,password_hash,consent_at,created_at,
      signup_consent_version,nickname,membership_type,specialist_number,hospital_address,medical_school,
      training_hospital,mobile_phone,email_opt_in_at,sms_opt_in_at,username,profession,specialty)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING`,
  )
    .bind(
      memberId,
      email,
      name,
      organization,
      licenseKey,
      await hashPassword(password),
      now,
      now,
      signupConsentVersion,
      nickname,
      memberType,
      specialist || null,
      hospitalAddress || null,
      medicalSchool || null,
      trainingHospital || null,
      phone,
      emailOptIn ? now : null,
      smsOptIn ? now : null,
      username,
      profession,
      specialty || null,
    )
    .run();
  if (!result.meta.changes) {
    const account = await DB.prepare("SELECT 1 FROM members WHERE username=?").bind(username).first();
    withNote("/member/join", account ? "usernameTaken" : "duplicate");
  }
  await createSession(DB, memberId);
  redirect("/member?note=joined");
}
export async function login(form) {
  const legacy = form.get("legacy") === "1";
  const identifier = fields(form, legacy ? "email" : "username").toLowerCase(),
    password = String(form.get("password") ?? "");
  const next = safeNext(fields(form, "next"));
  const back = "/member/login?" + new URLSearchParams({ next, ...(legacy ? { legacy: "1" } : {}) });
  if (!(legacy ? identifier && identifier.length <= 254 : isSignupUsername(identifier)) || !password || password.length > 128)
    withNote(back, "credentials");
  const { DB } = await portalEnv();
  const ip = (await headers()).get("cf-connecting-ip") || "local";
  if (
    !(await allowedAttempt(DB, "login-ip", ip, 80)) ||
    !(await allowedAttempt(DB, "login-account", identifier, 12))
  )
    withNote(back, "rate");
  const member = await DB.prepare(
    legacy ? "SELECT id,password_hash FROM members WHERE email=? AND username IS NULL AND withdrawn_at IS NULL"
      : "SELECT id,password_hash FROM members WHERE username=? AND withdrawn_at IS NULL",
  )
    .bind(identifier)
    .first();
  const valid = await checkPassword(
    password,
    member?.password_hash ||
      "00000000000000000000000000000000." + "0".repeat(64),
  );
  if (!member || !valid) withNote(back, "credentials");
  await createSession(DB, member.id);
  redirect(next);
}

export async function updateProfile(form) {
  const member = await requireMember();
  const path = "/member?view=edit";
  const nickname = fields(form, "nickname");
  const email = fields(form, "email").toLowerCase();
  const license = fields(form, "license");
  const specialist = fields(form, "specialist_number");
  const mobile = fields(form, "mobile_phone").replace(/[ -]/g, "");
  const organization = fields(form, "organization");
  const address = fields(form, "hospital_address");
  const school = fields(form, "medical_school");
  const trainingHospital = fields(form, "training_hospital");
  if (!nickname || nickname.length > 30 || organization.length > 120 || address.length > 240 || school.length > 120 || trainingHospital.length > 120)
    withNote(path, "invalid");
  if (!isSignupEmail(email)) withNote(path, "emailInvalid");
  if (((member.membership_type !== "general" || license) && !/^\d{1,10}$/.test(license)) ||
      ((member.profession === "rehab" || specialist) && !/^\d{1,20}$/.test(specialist)))
    withNote(path, "licenseRequired");
  if (mobile && !/^01[016789]\d{7,8}$/.test(mobile)) withNote(path, "phoneRequired");

  const { DB } = await portalEnv();
  const result = await DB.prepare(`UPDATE OR IGNORE members SET nickname=?, email=?, license_number=?, specialist_number=?,
    mobile_phone=COALESCE(?,mobile_phone), organization=?, hospital_address=?, medical_school=?, training_hospital=? WHERE id=? AND withdrawn_at IS NULL`)
    .bind(nickname, email, license || "unlicensed:" + member.id, specialist || null,
      mobile || null, organization, address || null, school || null, trainingHospital || null, member.id)
    .run();
  if (!result.meta.changes) withNote(path, "profileDuplicate");
  refresh();
  withNote("/member?view=profile", "profileUpdated");
}

export async function withdrawMember(_state, form) {
  const member = await requireMember();
  const password = form.get("password");
  if (typeof password !== "string" || !password || password.length > 128)
    return "현재 비밀번호를 입력해 주세요.";

  const { DB } = await portalEnv();
  if (!(await allowedAttempt(DB, "withdraw", member.id, 8)))
    return "요청이 많습니다. 15분 후 다시 시도해 주세요.";

  const account = await DB.prepare("SELECT password_hash FROM members WHERE id=? AND withdrawn_at IS NULL")
    .bind(member.id).first();
  if (!account || !(await checkPassword(password, account.password_hash)))
    return "비밀번호가 일치하지 않습니다.";

  const jar = await cookies();
  const token = jar.get(sessionCookie)?.value;
  const now = timestamp();
  const change = await DB.prepare(`
    UPDATE members SET withdrawn_at=?, username=NULL, nickname=NULL, name='탈퇴 회원',
      email='withdrawn:'||id, license_number='withdrawn:'||id, password_hash='', organization='',
      membership_type=NULL, profession=NULL, specialty=NULL, specialist_number=NULL, mobile_phone=NULL,
      hospital_address=NULL, medical_school=NULL, training_hospital=NULL, approved_at=NULL,
      email_opt_in_at=NULL, sms_opt_in_at=NULL, profile_opt_in_at=NULL
    WHERE id=? AND withdrawn_at IS NULL AND password_hash=?
      AND EXISTS (SELECT 1 FROM sessions WHERE member_id=members.id AND token_hash=? AND expires_at>?)
  `).bind(now, member.id, account.password_hash, await digest(token || ""), now).run();
  if (!change.meta.changes) return "탈퇴를 완료할 수 없습니다. 다시 로그인한 뒤 시도해 주세요.";

  jar.delete(sessionCookie);
  withNote("/member/login", "withdrawn");
}

export async function logout() {
  const jar = await cookies(),
    token = jar.get(sessionCookie)?.value;
  if (token) {
    const { DB } = await portalEnv();
    await DB.prepare("DELETE FROM sessions WHERE token_hash=?")
      .bind(await digest(token))
      .run();
  }
  jar.delete(sessionCookie);
  redirect("/");
}
function conferenceDest(form, eventId) {
  return (fields(form, "return_to") === "education" ? "/education/event/" : "/member/events/") + encodeURIComponent(eventId);
}
function conferenceNote(path, note) {
  redirect(path + "?note=" + encodeURIComponent(note) + "#registration");
}

async function rememberConferenceGuest(eventId, registrationId) {
  const requestHeaders = await headers();
  await rememberGuestRegistration(eventId, registrationId, requestHeaders.get("origin")?.startsWith("https://") ?? true);
}

export async function enroll(form) {
  const eventId = fields(form, "event");
  const path = conferenceDest(form, eventId);
  const m = await currentMember(),
    { DB } = await portalEnv(),
    now = timestamp();
  const event = await DB.prepare("SELECT updated_at,fee,registration_settings FROM events WHERE id=? AND published=1 AND is_test=0")
    .bind(eventId).first();
  if (!event) conferenceNote(path, "unavailable");
  const settings = readConferenceSettings(event.registration_settings);
  const guestRequest = fields(form, "guest_request");
  if (!m && (!settings?.allowGuests || !guestRegistrationIdPattern.test(guestRequest))) {
    conferenceNote(path, "unavailable");
  }
  let details = null;
  let category = null;
  if (settings) {
    if (fields(form, "event_version") !== event.updated_at) conferenceNote(path, "eventChanged");
    const selection = fields(form, "registration_category");
    category = /^\d{1,2}$/.test(selection) ? settings.categories[Number(selection)] : null;
    if (!category) conferenceNote(path, "eventApplication");
    details = {};
    const applicantFields = conferenceApplicantFields(settings, m);
    for (const { key, max } of conferenceFields) {
      const mode = applicantFields[key];
      if (mode === "off") continue;
      const value = fields(form, "applicant_" + key);
      if (value.length > max || (mode === "required" && !value) ||
          (value && key === "email" && !isSignupEmail(value)) ||
          (value && key === "license" && !/^\d+$/.test(value)) ||
          (value && key === "phone" && !isConferencePhone(normalizeConferencePhone(value)))) {
        conferenceNote(path, "eventApplication");
      }
      if (value) details[key] = value;
    }
  }
  if (!m) {
    const ip = (await headers()).get("cf-connecting-ip") || "local";
    if (!(await allowedAttempt(DB, "guest-conference", ip, 30))) conferenceNote(path, "rate");
  }
  const applicantDetails = details && JSON.stringify(details);
  const result = await DB.prepare(
    `INSERT INTO registrations(id,event_id,member_id,status,fee,created_at,applicant_details,registration_category)
    SELECT ?,e.id,?,CASE WHEN (SELECT COUNT(*) FROM registrations WHERE event_id=e.id AND status='registered') < e.capacity THEN 'registered' ELSE 'waiting' END,?,?,?,?
    FROM events e WHERE e.id=? AND e.updated_at=? AND e.published=1 AND e.is_test=0 AND (e.opens_at<=? OR (?=1 AND e.priority_opens_at<=?)) AND e.closes_at>? AND (e.members_only=0 OR ?=1)
    ON CONFLICT(event_id,member_id) DO UPDATE SET status=excluded.status,fee=excluded.fee,created_at=excluded.created_at,applicant_details=excluded.applicant_details,
    registration_category=excluded.registration_category,paid_at=NULL,attended_at=NULL WHERE registrations.status='cancelled'
    ON CONFLICT(id) DO NOTHING`,
  )
    .bind(
      m ? id() : guestRequest,
      m?.id ?? null,
      category?.fee ?? event.fee,
      now,
      applicantDetails,
      category?.label ?? null,
      eventId,
      event.updated_at,
      now,
      Number(qualified(m)),
      now,
      now,
      Number(qualified(m)),
    )
    .run();
  const guestSaved = !m && (result.meta.changes || await DB.prepare(
    `SELECT 1 FROM registrations WHERE id=? AND event_id=? AND member_id IS NULL
     AND applicant_details=? AND registration_category=?`
  ).bind(guestRequest, eventId, applicantDetails, category.label).first());
  if (guestSaved) await rememberConferenceGuest(eventId, guestRequest);
  conferenceNote(path, result.meta.changes || guestSaved ? "registered" : "unavailable");
}
export async function cancelRegistration(form) {
  const eventId = fields(form, "event"),
    path = conferenceDest(form, eventId);
  const m = await requireMember("/member/events/" + encodeURIComponent(eventId)),
    { DB } = await portalEnv(),
    now = timestamp();
  const [change] = await DB.batch([
    DB.prepare(
      "UPDATE registrations SET status='cancelled' WHERE event_id=? AND member_id=? AND status IN ('waiting','registered') AND paid_at IS NULL AND attended_at IS NULL AND EXISTS(SELECT 1 FROM events WHERE id=? AND closes_at>?)",
    ).bind(eventId, m.id, eventId, now),
    DB.prepare(
      `UPDATE registrations SET status='registered' WHERE id=(
      SELECT r.id FROM registrations r JOIN events e ON e.id=r.event_id WHERE r.event_id=? AND r.status='waiting' AND e.closes_at>? AND e.capacity>(SELECT COUNT(*) FROM registrations WHERE event_id=e.id AND status='registered') ORDER BY r.created_at,r.id LIMIT 1
    )`,
    ).bind(eventId, now),
  ]);
  conferenceNote(path, change.meta.changes ? "cancelled" : "unavailable");
}
export async function consult(form) {
  const board = fields(form, "board");
  const path = ["qa", "insurance"].includes(board) ? "/member/consult/" + board : "/member/consult";
  const m = await requireMember(path),
    category = board ? "사무국 문의" : fields(form, "category"),
    subject = fields(form, "subject"),
    body = fields(form, "body");
  if (
    !["법률상담", "회원 고충", "공동구매 문의", "사무국 문의"].includes(
      category,
    ) ||
    !subject ||
    subject.length > 120 ||
    !body ||
    body.length > 3000
  )
    withNote(path, "invalid");
  if (category === "법률상담" && !qualified(m))
    withNote(path, "approval");
  const { DB } = await portalEnv();
  if (!(await allowedAttempt(DB, "consult", m.id, 8)))
    withNote(path, "rate");
  const now = timestamp();
  await DB.prepare(
    "INSERT INTO consultations(id,member_id,category,subject,body,updated_at,created_at,board) VALUES(?,?,?,?,?,?,?,?)",
  )
    .bind(id(), m.id, category, subject, body, now, now, ["qa","insurance"].includes(board) ? board : null)
    .run();
  withNote(path, "sent");
}

const fileAccess = `(access='public' OR CASE WHEN EXISTS(SELECT 1 FROM lecture_video_cards WHERE file_id=files.id)
  THEN ?=1 ELSE ?=1 END)`;

export async function saveFile(form) {
  const fid = fields(form, "file"),
    path = "/member/reading/" + encodeURIComponent(fid);
  const m = await requireMember(path),
    { DB } = await portalEnv();
  if (fields(form, "mode") === "remove") {
    await DB.prepare("DELETE FROM saved_files WHERE member_id=? AND file_id=?")
      .bind(m.id, fid)
      .run();
  } else {
    await DB.prepare(
      `INSERT OR IGNORE INTO saved_files(member_id,file_id,saved_at) SELECT ?,id,? FROM files WHERE id=? AND hidden=0 AND ${fileAccess}`,
    )
      .bind(m.id, timestamp(), fid, Number(m.role === "staff" || Boolean(m.dues_paid_this_year)), Number(qualified(m)))
      .run();
  }
  redirect(path);
}

export async function rememberPosition(fid, seconds) {
  if (
    typeof fid !== "string" ||
    fid.length > 80 ||
    !Number.isInteger(seconds) ||
    seconds < 0 ||
    seconds > 604800
  )
    return;
  const m = await requireMember(),
    { DB } = await portalEnv();
  await DB.prepare(
    `INSERT INTO watch_progress(member_id,file_id,seconds,updated_at) SELECT ?,id,?,? FROM files WHERE id=? AND hidden=0 AND mime LIKE 'video/%' AND ${fileAccess}
    ON CONFLICT(member_id,file_id) DO UPDATE SET seconds=excluded.seconds,updated_at=excluded.updated_at`,
  )
    .bind(m.id, seconds, timestamp(), fid, Number(m.role === "staff" || Boolean(m.dues_paid_this_year)), Number(qualified(m)))
    .run();
}

export async function recordLectureView(fileId, playbackId) {
  if (typeof fileId !== "string" || fileId.length > 100 || typeof playbackId !== "string"
    || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(playbackId)) return;
  const member = await currentMember();
  if (!member?.dues_paid_this_year || member.role === "staff") return;
  const { DB } = await portalEnv();
  await DB.prepare(
    `INSERT OR IGNORE INTO lecture_video_views(file_id,playback_id)
     SELECT f.id,? FROM lecture_video_cards c JOIN files f ON f.id=c.file_id
     WHERE c.file_id=? AND f.hidden=0 AND f.kind='lecture' AND f.mime LIKE 'video/%'`,
  ).bind(playbackId, fileId).run();
}
