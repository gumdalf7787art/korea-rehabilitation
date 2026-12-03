import "server-only";
import {normalizeConferencePhone} from "./conference-registration";

export async function sendTicketSms(env,id,eventId){
  const db=env.DB;
  const row=await db.prepare(`SELECT e.title,r.qr_token,r.fee,coalesce(nullif(json_extract(r.applicant_details,'$.phone'),''),m.mobile_phone,'') AS phone
    FROM registrations r JOIN events e ON e.id=r.event_id LEFT JOIN members m ON m.id=r.member_id
    WHERE r.id=? AND r.event_id=? AND r.qr_token IS NOT NULL`).bind(id,eventId).first();
  if(!row)return "unavailable";
  if(!env.SENS_ACCESS_KEY || !env.SENS_SECRET_KEY || !env.SENS_SERVICE_ID || !env.SENS_FROM)return "qrSmsSetup";
  const to=normalizeConferencePhone(row.phone);
  if(!/^01\d{8,9}$/.test(to))return "qrSmsPhone";
  const claim="sending:"+crypto.randomUUID();
  const lock=await db.prepare("UPDATE registrations SET qr_sms=? WHERE id=? AND qr_token=? AND (qr_sms IS NULL OR qr_sms='failed')").bind(claim,id,row.qr_token).run();
  if(!lock.meta.changes)return "unavailable";
  let state="unknown";
  try{
    const timestamp = String(Date.now());
    const path = "/sms/v2/services/" + env.SENS_SERVICE_ID + "/messages";
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey("raw", encoder.encode(env.SENS_SECRET_KEY),
      {name:"HMAC",hash:"SHA-256"}, false, ["sign"]);
    const signed = await crypto.subtle.sign("HMAC", key,
      encoder.encode("POST " + path + "\n" + timestamp + "\n" + env.SENS_ACCESS_KEY));
    const signature = btoa(String.fromCharCode(...new Uint8Array(signed)));
    const url = new URL("/ticket/" + row.qr_token, env.CONFERENCE_QR_ORIGIN || "https://korea-rehabilitation.gumdalf7787.workers.dev");
    const content = "[대한재활의학과의사회] " + row.title +
      (row.fee > 0 ? " 입금이 확인되었습니다." : " 등록이 완료되었습니다.") + "\n입장·퇴소 QR " + url;
    const res = await fetch("https://sens.apigw.ntruss.com" + path, {
      method:"POST",
      headers:{
        "Content-Type":"application/json; charset=utf-8",
        "x-ncp-apigw-timestamp":timestamp,
        "x-ncp-iam-access-key":env.SENS_ACCESS_KEY,
        "x-ncp-apigw-signature-v2":signature,
      },
      body:JSON.stringify({type:"LMS",contentType:"COMM",countryCode:"82",
        from:normalizeConferencePhone(env.SENS_FROM),content,messages:[{to}]}),
    });
    if (res.status === 202) {
      const data = await res.json();
      if (data.requestId) state = "sent";
    } else if (res.status >= 400 && res.status < 500 && res.status !== 408) {
      state = "failed";
    }
  }catch{/* A missing response may follow a successful provider submission. */}
  await db.prepare("UPDATE registrations SET qr_sms=? WHERE id=? AND qr_sms=?").bind(state,id,claim).run();
  return state==="sent"?"qrSmsSent":state==="failed"?"qrSmsFailed":"qrSmsUnknown";
}
