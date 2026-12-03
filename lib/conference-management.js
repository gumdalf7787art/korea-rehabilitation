import "server-only";
import { normalizeConferencePhone } from "./conference-registration";

export const conferenceRosterPageSize = 30;
export const conferenceNeedsPayment = "status='registered' AND fee>0 AND paid_at IS NULL";

export async function listManagedConferences(db, section, now, limit, offset) {
  const finished = "e.closes_at<=?1 OR e.ends_at<=?1";
  const { results } = await db.prepare(
    `SELECT e.id,e.title,e.starts_at,e.ends_at,e.opens_at,e.closes_at,e.priority_opens_at,e.published
     FROM events e WHERE e.is_test=0 AND ${section === "closed" ? `(${finished})` : `NOT (${finished})`}
     ORDER BY ${section === "closed" ? "e.starts_at DESC" : "e.starts_at"} ,e.id LIMIT ?2 OFFSET ?3`
  ).bind(now, limit, offset).all();
  return results;
}

export async function getManagedConference(db, id) {
  return db.prepare(
    `SELECT e.id,e.title,e.starts_at,e.ends_at,e.opens_at,e.closes_at,e.priority_opens_at,e.published,
       e.location,e.sms_template,e.registration_settings,
       (SELECT count(*) FROM registrations WHERE event_id=e.id AND status IN ('registered','waiting')) AS received,
       (SELECT count(*) FROM registrations WHERE event_id=e.id AND status='registered' AND fee>0 AND paid_at IS NOT NULL) AS paid,
       (SELECT count(*) FROM registrations WHERE event_id=e.id AND ${conferenceNeedsPayment}) AS unpaid
     FROM events e WHERE e.id=? AND e.is_test=0`
  ).bind(id).first();
}

const roster = `WITH applicants AS (
    SELECT r.id,r.created_at,r.status,r.fee,r.paid_at,r.attended_at,r.departed_at,r.qr_sms,(r.qr_token IS NOT NULL) AS has_ticket,r.registration_category,
      row_number() OVER (ORDER BY r.created_at,r.id) AS ordinal,
      coalesce(nullif(json_extract(r.applicant_details,'$.name'),''),m.name,'이름 미입력') AS name,
      coalesce(nullif(json_extract(r.applicant_details,'$.organization'),''),m.organization,'') AS organization,
      coalesce(nullif(json_extract(r.applicant_details,'$.email'),''),m.email,'') AS email,
      coalesce(nullif(json_extract(r.applicant_details,'$.phone'),''),m.mobile_phone,'') AS phone,
      coalesce(nullif(json_extract(r.applicant_details,'$.license'),''),
               CASE WHEN m.license_number NOT LIKE 'unlicensed:%' THEN m.license_number END,'') AS license
    FROM registrations r LEFT JOIN members m ON m.id=r.member_id
    WHERE r.event_id=?1
  ), cleaned AS (
    SELECT *,replace(replace(replace(replace(phone,'-',''),' ',''),'(',''),')','') AS raw_phone,
      replace(replace(license,'-',''),' ','') AS license_key FROM applicants
  ), roster AS (
    SELECT *,CASE WHEN substr(raw_phone,1,3)='+82' THEN '0'||substr(raw_phone,4) ELSE raw_phone END AS phone_key
    FROM cleaned
  )`;

export async function getConferenceRoster(db, eventId, query, unpaid, offset) {
  const digits = normalizeConferencePhone(query);
  const { results } = await db.prepare(
    `${roster} SELECT * FROM roster WHERE
      (?2='' OR instr(lower(name),lower(?2))>0 OR instr(lower(email),lower(?2))>0
      OR cast(ordinal AS TEXT)=?2 OR (?3<>'' AND (instr(phone_key,?3)>0 OR instr(license_key,?3)>0)))
      AND (?4=0 OR (${conferenceNeedsPayment}))
      ORDER BY ordinal LIMIT ?5 OFFSET ?6`
  ).bind(eventId, query, /^\+?\d+$/.test(digits) ? digits : "", Number(unpaid), conferenceRosterPageSize + 1, offset).all();
  return results;
}

export async function getConferenceRosterForExport(db, eventId, unpaid) {
  const { results } = await db.prepare(
    `${roster} SELECT ordinal,name,license,organization,phone,email,registration_category,
      status,fee,created_at,paid_at,attended_at,departed_at
    FROM roster ${unpaid ? `WHERE ${conferenceNeedsPayment}` : ""}
    ORDER BY ordinal`
  ).bind(eventId).all();
  return results;
}

export async function getReminderTargets(db, eventId) {
  return db.prepare(
    `${roster} SELECT count(*) AS total, count(DISTINCT CASE
      WHEN phone_key GLOB '010[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]' THEN phone_key END) AS recipients,
      count(CASE WHEN phone_key NOT GLOB '010[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]' THEN 1 END) AS missing
      FROM roster WHERE ${conferenceNeedsPayment}`
  ).bind(eventId).first();
}

export async function getConferenceTrend(db, event, now, { trendYears, trendSeason }) {
  const cutoff = new Date(Date.parse(event.starts_at) + 9 * 3600000);
  const month = cutoff.getUTCMonth();
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - Number(trendYears));
  if (cutoff.getUTCMonth() !== month) cutoff.setUTCDate(0);
  const cutoffDay = cutoff.toISOString().slice(0, 10);
  const [seasonTitle, seasonalAlternative] = trendSeason === "spring" ? ["춘계", "봄학술대회"]
    : trendSeason === "fall" ? ["추계", "가을학술대회"] : ["", ""];
  const { results } = await db.prepare(
    `WITH series AS (
        SELECT id,title,starts_at FROM events WHERE id=?1
        UNION ALL
        SELECT e.id,e.title,e.starts_at FROM events e
        WHERE e.is_test=0 AND e.id<>?1 AND e.ends_at<=?2 AND e.starts_at<?3
          AND date(e.starts_at,'+9 hours')>=?4
          AND (?5='' OR instr(replace(e.title,' ',''),?5)>0 OR instr(replace(e.title,' ',''),?6)>0)
          AND EXISTS (
            SELECT 1 FROM registrations r
            WHERE r.event_id=e.id AND r.status IN ('registered','waiting') AND r.created_at<=?2
              AND date(r.created_at,'+9 hours')<=date(e.starts_at,'+9 hours')
          )
      )
      SELECT s.id,s.title,s.starts_at,
        cast(julianday(date(s.starts_at,'+9 hours'))-julianday(date(r.created_at,'+9 hours')) AS INTEGER) AS days,
        count(r.id) AS tally
      FROM series s LEFT JOIN registrations r
        ON r.event_id=s.id AND r.status IN ('registered','waiting') AND r.created_at<=?2
        AND date(r.created_at,'+9 hours')<=date(s.starts_at,'+9 hours')
      GROUP BY s.id,s.title,s.starts_at,days
      ORDER BY s.id<>?1,s.starts_at DESC,s.id,days DESC`
  ).bind(event.id, now, event.starts_at, cutoffDay, seasonTitle, seasonalAlternative).all();
  const grouped = new Map();
  for (const { id, title, starts_at, days, tally } of results) {
    if (!grouped.has(id)) grouped.set(id, { id, title, starts_at, counts: [] });
    if (days !== null) grouped.get(id).counts.push({ days, tally });
  }
  return [...grouped.values()];
}
