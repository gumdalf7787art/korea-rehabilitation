"use server";

import { headers } from "next/headers";
import { guestCodePattern } from "../../../lib/conference-confirmation";
import { allowedAttempt, portalEnv } from "../../../lib/portal";

const resultColumns = "e.title,e.starts_at,e.ends_at,r.status,r.paid_at IS NOT NULL AS paid,r.fee>0 AS has_fee";
const visibleRegistrations = "FROM registrations r JOIN events e ON e.id=r.event_id";

function normalizePhone(value) {
  return value.replace(/[ ()-]/g, "").replace(/^\+82/, "0");
}

export async function lookupRegistrations(_previous, form) {
  const byCode = form.get("method") === "code";
  const code = String(form.get("code") || "").trim().toLowerCase();
  const name = String(form.get("name") || "").trim();
  const phone = normalizePhone(String(form.get("phone") || "").trim());
  if (byCode ? !guestCodePattern.test(code) : !name || name.length > 80 || !/^\d{9,15}$/.test(phone)) {
    return { message: byCode ? "등록 확인 코드를 확인해 주세요." : "성명과 휴대전화 번호를 확인해 주세요." };
  }

  const { DB } = await portalEnv();
  const ip = (await headers()).get("cf-connecting-ip") || "local";
  if (!(await allowedAttempt(DB, "conference-history-ip", ip, 20)) ||
      (!byCode && !(await allowedAttempt(DB, "conference-history-phone", phone, 10)))) {
    return { message: "조회 요청이 많습니다. 15분 후 다시 시도해 주세요." };
  }

  const query = byCode
    ? DB.prepare(`SELECT ${resultColumns} ${visibleRegistrations}
        WHERE r.id=? AND r.member_id IS NULL AND e.published=1 AND e.is_test=0`).bind(code)
    : DB.prepare(`WITH candidates AS (
        SELECT ${resultColumns},
          coalesce(nullif(trim(json_extract(r.applicant_details,'$.name')),''),trim(m.name),'') AS lookup_name,
          replace(replace(replace(replace(
            coalesce(nullif(trim(json_extract(r.applicant_details,'$.phone')),''),m.mobile_phone,''),
            '-',''),' ',''),'(',''),')','') AS lookup_phone
        ${visibleRegistrations}
        LEFT JOIN members m ON m.id=r.member_id
        WHERE e.published=1 AND e.is_test=0
      )
      SELECT title,starts_at,ends_at,status,paid,has_fee FROM candidates
      WHERE lookup_name=? AND CASE WHEN substr(lookup_phone,1,3)='+82'
        THEN '0'||substr(lookup_phone,4) ELSE lookup_phone END=?
      ORDER BY starts_at DESC`).bind(name, phone);

  const { results } = await query.all();
  return results.length ? { results } : {
    message: "일치하는 등록 내역을 찾지 못했습니다. 신청할 때 사용한 정보를 확인해 주세요.",
  };
}
