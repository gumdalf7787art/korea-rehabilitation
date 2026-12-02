"use server";

import { Buffer } from "node:buffer";
import { headers } from "next/headers";
import { conferenceFields, isConferencePhone, normalizeConferencePhone } from "../../../lib/conference-registration";
import { guestRegistrationIdForEvent } from "../../../lib/conference-confirmation";
import { canIssueEventReceipt, receiptSealKey } from "../../../lib/event-payment";
import { allowedAttempt, currentMember, digest, portalEnv } from "../../../lib/portal";

const resultColumns = `e.title,e.starts_at,e.ends_at,r.status,r.id,r.event_id,r.fee,r.paid_at,
  r.member_id,r.applicant_details,r.registration_category`;

function applicantDetails(submitted, canViewFull, name, phone) {
  return conferenceFields.flatMap(({ key, label }) => {
    const value = submitted[key] || (key === "name" ? name : key === "phone" ? phone : "");
    if (typeof value !== "string" || !value.trim()) return [];
    if (!canViewFull && key === "license") return [[label, "••••" + (value.length > 2 ? value.slice(-2) : "")]];
    if (!canViewFull && key === "email") {
      const [local, domain] = value.split("@");
      return [[label, domain ? local.slice(0, 1) + "••••@" + domain : "••••"]];
    }
    return [[label, value]];
  });
}

export async function lookupRegistrations(_previous, form) {
  const name = String(form.get("name") || "").trim();
  const phone = normalizeConferencePhone(String(form.get("phone") || "").trim());
  if (!name || name.length > 80 || !isConferencePhone(phone)) {
    return { message: "성명과 휴대전화 번호를 확인해 주세요." };
  }

  const { DB, FILES } = await portalEnv();
  const ip = (await headers()).get("cf-connecting-ip") || "local";
  if (!(await allowedAttempt(DB, "conference-history-ip", ip, 20)) ||
      !(await allowedAttempt(DB, "conference-history-phone", phone, 10))) {
    return { message: "조회 요청이 많습니다. 15분 후 다시 시도해 주세요." };
  }

  const { results } = await DB.prepare(`WITH candidates AS (
        SELECT ${resultColumns},
          coalesce(nullif(trim(json_extract(r.applicant_details,'$.name')),''),trim(m.name),'') AS lookup_name,
          replace(replace(replace(replace(
            coalesce(nullif(trim(json_extract(r.applicant_details,'$.phone')),''),m.mobile_phone,''),
            '-',''),' ',''),'(',''),')','') AS lookup_phone
        FROM registrations r JOIN events e ON e.id=r.event_id
        LEFT JOIN members m ON m.id=r.member_id
        WHERE e.published=1 AND e.is_test=0
      )
      SELECT * FROM candidates
      WHERE lookup_name=? AND CASE WHEN substr(lookup_phone,1,3)='+82'
        THEN '0'||substr(lookup_phone,4) ELSE lookup_phone END=?
      ORDER BY starts_at DESC`).bind(name, phone).all();
  if (!results.length) {
    return { message: "일치하는 등록 내역을 찾지 못했습니다. 신청할 때 사용한 정보를 확인해 주세요." };
  }
  const member = await currentMember();
  const registrations = await Promise.all(results.map(async (row) => {
    const { title, starts_at, ends_at, status, fee, paid_at } = row;
    const canViewFull = row.member_id
      ? row.member_id === member?.id
      : row.id === await guestRegistrationIdForEvent(row.event_id);
    const submitted = JSON.parse(row.applicant_details || "{}") ?? {};
    const registration = {
      title, starts_at, ends_at, status, paid: Boolean(paid_at), fee,
      category: row.registration_category,
      applicant: applicantDetails(submitted, canViewFull, name, phone),
    };
    if (row.member_id !== null || !canIssueEventReceipt(row)) return registration;

    // Keep the internal registration ID out of the printable receipt.
    const reference = (await digest("guest-event-receipt:" + row.id)).slice(0, 20).toUpperCase();
    return {
      ...registration,
      receipt: {
        payer: { name: submitted.name || name, organization: submitted.organization },
        payment: { id: reference, title, fee, paid_at },
      },
    };
  }));
  const seal = registrations.some(({ receipt }) => receipt) ? await FILES.get(receiptSealKey()) : null;
  const sealSrc = seal ? "data:image/png;base64," + Buffer.from(await seal.arrayBuffer()).toString("base64") : null;
  return { results: registrations, sealSrc };
}
