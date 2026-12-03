import "server-only";
import {normalizeConferencePhone} from "./conference-registration";

export async function sendTicketSms(env,id,eventId){
  const db=env.DB;
  const row=await db.prepare(`SELECT e.title,r.qr_token,r.fee,coalesce(nullif(json_extract(r.applicant_details,'$.phone'),''),m.mobile_phone,'') AS phone
    FROM registrations r JOIN events e ON e.id=r.event_id LEFT JOIN members m ON m.id=r.member_id
    WHERE r.id=? AND r.event_id=? AND r.qr_token IS NOT NULL`).bind(id,eventId).first();
  if(!row)return "unavailable";
  if(!env.SOLAPI_API_KEY || !env.SOLAPI_API_SECRET || !env.SOLAPI_FROM)return "qrSmsSetup";
  const to=normalizeConferencePhone(row.phone);
  if(!/^01\d{8,9}$/.test(to))return "qrSmsPhone";
  const claim="sending:"+crypto.randomUUID();
  const lock=await db.prepare("UPDATE registrations SET qr_sms=? WHERE id=? AND qr_token=? AND (qr_sms IS NULL OR qr_sms='failed')").bind(claim,id,row.qr_token).run();
  if(!lock.meta.changes)return "unavailable";
  let state="unknown";
  try{
    const date=new Date().toISOString(),salt=crypto.randomUUID(),encoder=new TextEncoder();
    const key=await crypto.subtle.importKey("raw",encoder.encode(env.SOLAPI_API_SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
    const bytes=await crypto.subtle.sign("HMAC",key,encoder.encode(date+salt));
    const signature=Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,"0")).join("");
    const url=new URL("/ticket/"+row.qr_token,env.CONFERENCE_QR_ORIGIN || "https://korea-rehabilitation.gumdalf7787.workers.dev");
    const res=await fetch("https://api.solapi.com/messages/v4/send-many/detail",{method:"POST",headers:{"Content-Type":"application/json",Authorization:`HMAC-SHA256 apiKey=${env.SOLAPI_API_KEY}, date=${date}, salt=${salt}, signature=${signature}`},body:JSON.stringify({messages:[{from:env.SOLAPI_FROM,to,text:"[대한재활의학과의사회] "+row.title+(row.fee>0?" 입금이 확인되었습니다.":" 등록이 완료되었습니다.")+"\n입장·퇴소 QR "+url}]})});
    const data=await res.json();
    if(res.ok && data.groupInfo?.groupId && !data.failedMessageList?.length)state="sent";
    else if(res.status<500)state="failed";
  }catch{/* A missing response may follow a successful provider submission. */}
  await db.prepare("UPDATE registrations SET qr_sms=? WHERE id=? AND qr_sms=?").bind(state,id,claim).run();
  return state==="sent"?"qrSmsSent":state==="failed"?"qrSmsFailed":"qrSmsUnknown";
}
