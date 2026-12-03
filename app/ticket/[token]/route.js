import QRCode from "qrcode";
import { portalEnv } from "../../../lib/portal";

export async function GET(request,{params}) {
  const {token}=await params;
  const headers={"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex, nofollow","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'"};
  const {DB}=await portalEnv();
  const event=/^[0-9a-f]{48}$/.test(token) && await DB.prepare("SELECT e.title FROM registrations r JOIN events e ON e.id=r.event_id WHERE r.qr_token=?").bind(token).first();
  if(!event) return new Response("사용할 수 없는 학술대회 QR입니다.",{status:404,headers:{...headers,"Content-Type":"text/plain; charset=utf-8"}});
  const title=event.title.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  const svg=await QRCode.toString(token,{type:"svg",width:320,margin:4});
  return new Response(`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>학술대회 등록 QR</title><style>body{font:18px system-ui;color:#122947;text-align:center;margin:10vh auto;padding:1rem}svg{max-width:92%;height:auto}</style><main><h1>${title}</h1><h2>등록 QR코드</h2>${svg}<p>입장과 퇴장 시 이 화면을 보여주세요.</p></main></html>`,{headers:{...headers,"Content-Type":"text/html; charset=utf-8"}});
}
