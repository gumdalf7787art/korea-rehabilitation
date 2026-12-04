import "server-only";
import { normalizeConferencePhone } from "./conference-registration";
import { memberProfessionLabel } from "./member-consent";
import { koreaYear } from "./portal";

export const memberRosterPageSize = 30;

export function memberReportYear(value) {
  const year = typeof value === "string" && /^\d{4}$/.test(value) ? Number(value) : 0;
  const current = koreaYear();
  return year >= 2000 && year <= current + 1 ? year : current;
}

export function memberRosterColumns(year) {
  return [
    ["name", "성명", 16], ["username", "아이디", 19], ["nickname", "닉네임", 18],
    ["mobile_phone", "휴대전화", 19], ["email", "이메일", 32], ["profession_label", "회원 분류", 22],
    ["specialty", "과 분류", 22], ["license_number", "의사면허번호", 19], ["specialist_number", "전문의 번호", 19],
    ["organization", "병원명·소속", 26], ["hospital_address", "병원 주소", 34],
    ["medical_school", "출신학교", 23], ["training_hospital", "수련병원", 24],
    ["email_preference", "이메일 수신", 17], ["sms_preference", "SMS 수신", 16],
    ["created_at", "가입일", 20, "date"], ["dues_status", `${year}년 연회비`, 17],
    ["amount", "납부 금액(원)", 16, "money"], ["paid_at", "납부일", 20, "date"],
  ];
}

// One dues row per member and year. Only actual payments count toward the annual roster.
const annualPayment = "d.member_id=m.id AND d.year=?1 AND d.is_test=0 AND d.paid_at IS NOT NULL";

export function getMemberCounts(db, year) {
  return db.prepare(
    `SELECT count(*) AS total,count(d.member_id) AS paid
     FROM members m LEFT JOIN member_dues_records d ON ${annualPayment} WHERE m.withdrawn_at IS NULL`
  ).bind(year).first();
}

export async function getMemberDuesTrend(db, currentYear, now) {
  const { results } = await db.prepare(
    `WITH RECURSIVE
       changes(year, delta) AS (
         SELECT cast(strftime('%Y',created_at,'+9 hours') AS integer),1
         FROM members WHERE julianday(created_at)<=julianday(?2)
         UNION ALL
         SELECT cast(strftime('%Y',withdrawn_at,'+9 hours') AS integer),-1
         FROM members WHERE julianday(withdrawn_at)<=julianday(?2)
       ),
       membership AS (SELECT year,sum(delta) AS net FROM changes WHERE year IS NOT NULL GROUP BY year),
       payments AS (
         SELECT year,count(*) AS paid FROM member_dues_records
         WHERE year BETWEEN 1900 AND ?1 AND paid_at IS NOT NULL AND is_test=0
         GROUP BY year
       ),
       included AS (SELECT year FROM membership UNION SELECT year FROM payments),
       years(year) AS (
         SELECT min(year) FROM included HAVING min(year) IS NOT NULL
         UNION ALL SELECT year+1 FROM years WHERE year<?1
       )
     SELECT y.year,sum(coalesce(m.net,0)) OVER (ORDER BY y.year) AS members,coalesce(p.paid,0) AS paid
     FROM years y LEFT JOIN membership m ON m.year=y.year LEFT JOIN payments p ON p.year=y.year
     ORDER BY y.year`
  ).bind(currentYear, now).all();
  return results;
}

export async function getMemberRoster(db, { year, paidOnly, search = "", offset }) {
  const raw = normalizeConferencePhone(search);
  const phone = /^\+?\d+$/.test(raw) ? raw : "";
  const withPaging = offset !== undefined;
  const args = [year, Number(paidOnly), search, phone];
  if (withPaging) args.push(memberRosterPageSize + 1, offset);
  const { results } = await db.prepare(
    `SELECT m.id,m.name,m.username,m.nickname,m.mobile_phone,m.email,m.profession,m.membership_type,m.specialty,
       CASE WHEN m.license_number NOT LIKE 'unlicensed:%' THEN m.license_number END AS license_number,
       m.specialist_number,m.organization,m.hospital_address,m.medical_school,m.training_hospital,
       m.email_opt_in_at,m.sms_opt_in_at,m.created_at,d.amount,d.paid_at
     FROM members m LEFT JOIN member_dues_records d ON ${annualPayment}
     WHERE m.withdrawn_at IS NULL AND (?2=0 OR d.member_id IS NOT NULL)
       AND (?3='' OR instr(lower(m.name||' '||coalesce(m.nickname,'')||' '||coalesce(m.username,'')||' '||
         m.email||' '||m.organization),lower(?3))>0
         OR (?4<>'' AND (instr(replace(replace(coalesce(m.mobile_phone,''),'-',''),' ',''),?4)>0
           OR (m.license_number NOT LIKE 'unlicensed:%' AND instr(m.license_number,?4)>0))))
     ORDER BY m.created_at DESC,m.id
     ${withPaging ? "LIMIT ?5 OFFSET ?6" : ""}`
  ).bind(...args).all();
  return results.map((member) => ({
    ...member,
    profession_label: memberProfessionLabel(member),
    email_preference: member.email_opt_in_at ? "수신" : "미동의",
    sms_preference: member.sms_opt_in_at ? "수신" : "미동의",
    dues_status: member.paid_at ? "납부 완료" : "납부 기록 없음",
  }));
}
