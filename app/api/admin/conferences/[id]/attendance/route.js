import {currentMember,portalEnv} from "../../../../../../lib/portal";
import {deskRows,recordScan} from "../../../../../../lib/conference-desk";

const json=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(request,{params}) {
  const site=request.headers.get("sec-fetch-site");
  const sameOrigin=site ? site==="same-origin" : request.headers.get("origin")===new URL(request.url).origin;
  if(!sameOrigin || (await currentMember())?.role!=="staff") return json({error:"관리자 로그인이 필요합니다."},403);
  const {id}=await params, {DB}=await portalEnv(), body=await request.json();
  if(body.action==="scan") return json(await recordScan(DB,id,body));
  if(body.action==="search" && typeof body.q==="string" && body.q.trim()) return json({rows:await deskRows(DB,id,body.q.trim().slice(0,100))});
  if(body.action==="print") return json({rows:await deskRows(DB,id,"",true)});
  if(body.action==="counts") return json(await DB.prepare("SELECT count(qr_token) AS tickets,count(attended_at) AS arrivals,count(departed_at) AS departures FROM registrations WHERE event_id=? AND status='registered'").bind(id).first());
  return json({error:"요청을 확인해 주세요."},400);
}
