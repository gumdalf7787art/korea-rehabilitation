import "server-only";

const identity = `coalesce(nullif(json_extract(r.applicant_details,'$.name'),''),m.name,'이름 미입력') AS name,
  coalesce(nullif(json_extract(r.applicant_details,'$.organization'),''),m.organization,'') AS organization,
  coalesce(nullif(json_extract(r.applicant_details,'$.phone'),''),m.mobile_phone,'') AS phone`;
const source = " FROM registrations r LEFT JOIN members m ON m.id=r.member_id WHERE r.event_id=? AND r.qr_token IS NOT NULL ";

export async function deskRows(db,eventId,query,forPrint=false) {
  if(forPrint) return (await db.prepare("SELECT name,organization,qr_token FROM (SELECT "+identity+",r.qr_token"+source+") ORDER BY name,qr_token").bind(eventId).all()).results;
  const digits=query.replace(/[^0-9]/g,"");
  return (await db.prepare("SELECT id,name,organization,substr(phone,-4) AS last4,attended_at,departed_at FROM (SELECT "+identity+",r.id,r.attended_at,r.departed_at"+source+
    ") WHERE instr(name,?)>0 OR (?<>'' AND instr(replace(replace(phone,'-',''),' ',''),?)>0) ORDER BY name,id LIMIT 30").bind(eventId,query,digits,digits).all()).results;
}

export async function recordScan(db,eventId,{mode,token,registration}) {
  if(!["in","out"].includes(mode) || !(token ? /^[0-9a-f]{48}$/.test(token) : typeof registration==="string" && registration.length<=128 && registration.length>0))
    return {error:"QR 또는 검색 결과를 다시 확인해 주세요."};
  const field=mode==="in"?"attended_at":"departed_at";
  const key=token?"qr_token":"id", value=token||registration;
  const condition="event_id=? AND "+key+"=? AND qr_token IS NOT NULL";
  const [change,details]=await db.batch([
    db.prepare("UPDATE registrations SET "+field+"=strftime('%Y-%m-%dT%H:%M:00.000Z','now') WHERE "+condition+" AND "+field+" IS NULL"+(mode==="out"?" AND attended_at IS NOT NULL":"")).bind(eventId,value),
    db.prepare("SELECT "+identity+",r.attended_at,r.departed_at"+source+" AND r."+key+"=?").bind(eventId,value)
  ]);
  const row=details.results[0];
  if(!row) return {error:"이 행사의 입장 가능한 등록 내역을 찾을 수 없습니다."};
  if(!row[field]) return {error:"접수 기록이 없습니다. 접수등록을 먼저 진행해 주세요."};
  return {name:row.name,organization:row.organization,time:row[field],changed:Boolean(change.meta.changes)};
}
