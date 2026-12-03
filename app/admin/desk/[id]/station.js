"use client";
import {useEffect,useRef,useState} from "react";
import {managementUrl} from "../../management-url";
import {downloadTickets,printLabel} from "./print";
import "./station.css";

const time=value=>new Intl.DateTimeFormat("ko-KR",{timeZone:"Asia/Seoul",dateStyle:"short",timeStyle:"short"}).format(new Date(value));
export default function Desk({id,title,poster}){
  const [mode,setMode]=useState(""),[counts,setCounts]=useState(null),[notice,setNotice]=useState(""),[qr,setQr]=useState(""),[query,setQuery]=useState(""),[rows,setRows]=useState(null),[busy,setBusy]=useState(false),[labels,setLabels]=useState(false);
  const input=useRef(null),lock=useRef(false);
  const api="/api/admin/conferences/"+encodeURIComponent(id);
  async function call(action,params={}){
    const res=await fetch(api+"/attendance",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,...params})});
    if(!res.ok) throw Error(res.status===403?"관리자 로그인을 확인해 주세요.":"서버 연결을 확인하고 다시 시도해 주세요.");
    const data=await res.json();if(data.error)throw Error(data.error);return data;
  }
  useEffect(()=>{let active=true;
    const refresh=()=>call("counts").then(data=>{if(active)setCounts(data)}).catch(()=>{if(active)setCounts(null)});
    refresh();const timer=setInterval(refresh,5000);return ()=>{active=false;clearInterval(timer)};
  },[id]);
  useEffect(()=>{input.current?.focus()},[mode,busy]);
  function switchMode(next){setMode(next);setNotice("");setQr("");setRows(null);setQuery("");}
  async function run(work){
    if(lock.current)return;lock.current=true;setBusy(true);setNotice("");
    try{await work()}catch(e){setNotice(e.message || "처리 결과를 확인하고 다시 시도해 주세요.")}finally{lock.current=false;setBusy(false)}
  }
  function scan(key){
    run(async()=>{const result=await call("scan",{mode,...key});
      const kind=mode==="in"?"접수":"퇴소";
      setNotice(result.name+" · "+(result.changed?kind+" 완료":"이미 "+kind+" 처리됨")+" · "+time(result.time));
      setQr("");setRows(null);setQuery("");
      if(labels && mode==="in" && result.changed)printLabel(result);
      call("counts").then(setCounts).catch(()=>setCounts(null));
    });
  }
  return <main className={"qrDesk "+(mode==="out"?"exitMode":"")}>
    <header style={{backgroundImage:"linear-gradient(90deg,#122947ed,#12294799),url("+poster+")"}}><h1>{title}</h1>
      <p>{counts?"발급 "+counts.tickets+"명 · 접수 "+counts.arrivals+"명 · 퇴소 "+counts.departures+"명":"집계 연결 확인 중"}</p></header>
    <section>{!mode?<div className="modeChoices"><button onClick={()=>switchMode("in")}>접수등록</button><button onClick={()=>switchMode("out")}>퇴소등록</button></div>:<>
      <h2>{mode==="in"?"접수등록 · 입장 모드":"퇴소등록 · 퇴장 모드"}</h2>
      <form onSubmit={e=>{e.preventDefault();const token=qr.trim();setQr("");scan({token})}}>
        <label>등록 QR 스캔<input ref={input} autoComplete="off" value={qr} disabled={busy} onChange={e=>setQr(e.target.value)} required placeholder="스캐너로 QR코드를 읽어주세요"/></label><button disabled={busy}>처리</button>
      </form>
      <form onSubmit={e=>{e.preventDefault();run(async()=>{const data=await call("search",{q:query});setRows(data.rows);if(!data.rows.length)setNotice("일치하는 신청자가 없습니다.")})}}>
        <label>이름·전화번호로 수동 접수<input value={query} onChange={e=>{setQuery(e.target.value);setRows(null)}} required maxLength={100}/></label><button disabled={busy}>검색</button>
      </form>
      {rows?.map(row=><p key={row.id}>{row.name} · {row.organization} · {row.last4} <button disabled={busy} onClick={()=>scan({registration:row.id})}>{mode==="in"?"접수":"퇴소"} 처리</button></p>)}
    </>}
    <p role="status" aria-live="polite">{busy?"처리 중… ":""}{notice}</p>
    <div className="deskTools">
      {mode && <button disabled={busy} onClick={()=>switchMode(mode==="in"?"out":"in")}>{mode==="in"?"퇴소등록":"접수등록"}으로 화면 전환</button>}
      <a href={managementUrl("events",{conference:id})}>화면 닫기</a></div>
    <hr/><div className="deskTools">
      <button disabled={busy} onClick={()=>run(async()=>{const {rows}=await call("print");if(!rows.length)throw Error("인쇄할 QR이 없습니다.");await downloadTickets(rows,title,n=>setNotice(n+" / "+rows.length+"명"));setNotice(rows.length+"명 인쇄 파일을 내려받았습니다. 파일을 열어 인쇄하거나 PDF로 저장하세요.")})}>전체 QR 인쇄 파일 받기</button>
      <a href={api+"/roster?view=attendance"} download>출결 엑셀 다운로드</a></div>
    <label><input type="checkbox" checked={labels} onChange={e=>setLabels(e.target.checked)}/> 입장 시 이름·소속 명찰 인쇄</label>
    </section></main>
}
