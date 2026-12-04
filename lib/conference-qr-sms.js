import "server-only";
import {normalizeConferencePhone} from "./conference-registration";
import { barobillSettings, sendBarobillSms } from "./barobill";

export async function sendTicketSms(env,id,eventId){
  const db=env.DB;
  const row=await db.prepare(`SELECT e.title,r.qr_token,r.fee,coalesce(nullif(json_extract(r.applicant_details,'$.phone'),''),m.mobile_phone,'') AS phone
    FROM registrations r JOIN events e ON e.id=r.event_id LEFT JOIN members m ON m.id=r.member_id
    WHERE r.id=? AND r.event_id=? AND r.qr_token IS NOT NULL`).bind(id,eventId).first();
  if(!row)return "unavailable";
  const useBarobill = env.CONFERENCE_SMS_PROVIDER === "barobill";
  const barobill = useBarobill ? barobillSettings(env) : null;
  const webhook = URL.parse(env.SOLAPI_CRM_WEBHOOK_URL || "");
  if (useBarobill && (barobill?.mode !== "production" || !/^\d{8,12}$/.test(barobill.sender))) return "qrSmsSetup";
  if (!useBarobill && (webhook?.origin !== "https://api.solapi.com" ||
    !webhook.pathname.startsWith("/crm-core/v1/webhooks/incoming/") ||
    !env.SOLAPI_CRM_WEBHOOK_SECRET)) return "qrSmsSetup";
  const to=normalizeConferencePhone(row.phone);
  if(!/^01\d{8,9}$/.test(to))return "qrSmsPhone";
  const claim="sending:"+crypto.randomUUID();
  const lock=await db.prepare("UPDATE registrations SET qr_sms=? WHERE id=? AND qr_token=? AND (qr_sms IS NULL OR qr_sms='failed')").bind(claim,id,row.qr_token).run();
  if(!lock.meta.changes)return "unavailable";
  let state="unknown";
  try{
    const url = new URL("/ticket/" + row.qr_token,
      env.CONFERENCE_QR_ORIGIN || "https://korea-rehabilitation.gumdalf7787.workers.dev");
    const message = "[대한재활의학과의사회] " + row.title +
      (row.fee > 0 ? " 입금이 확인되었습니다." : " 등록이 완료되었습니다.") + "\n입장·퇴소 QR " + url;
    if (useBarobill) {
      state = await sendBarobillSms(barobill, to, message);
    } else {
      const response = await fetch(webhook.href, {
        method: "POST",
        redirect: "manual",
        headers: {
          "Content-Type": "application/json",
          "x-webhook-secret": env.SOLAPI_CRM_WEBHOOK_SECRET,
        },
        body: JSON.stringify({ data: { phone: to, message } }),
      });
      console.info("conference QR CRM response", {
        status: response.status,
        json: response.headers.get("content-type")?.includes("application/json") ?? false,
      });
      if (response.ok) {
        const result = await response.json();
        if (result.success === true && (result.enrolled > 0 || result.deduplicated === true)) state = "sent";
        else if (result.success === true && result.enrolled === 0) state = "failed";
      }
      else if (response.status >= 400 && response.status < 500 && response.status !== 408) state = "failed";
    }
  } catch (error) {
    // An ambiguous result must remain locked to prevent duplicate text messages.
    console.warn("conference QR SMS request failed", {
      name: error instanceof Error ? error.name : "UnknownError",
      code: typeof error?.cause?.code === "string" ? error.cause.code.replace(/[^A-Z0-9_]/g, "").slice(0, 40) : undefined,
    });
  }
  await db.prepare("UPDATE registrations SET qr_sms=? WHERE id=? AND qr_sms=?").bind(state,id,claim).run();
  return state==="sent"?"qrSmsSent":state==="failed"?"qrSmsFailed":"qrSmsUnknown";
}
