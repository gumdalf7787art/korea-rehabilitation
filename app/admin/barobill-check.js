"use client";

import { useState } from "react";

function bankMessage(bank) {
  if (bank.status === "ok") return `${bank.date} 입출금 내역 ${bank.count.toLocaleString("ko-KR")}건`;
  if (bank.status === "setup") return "계좌조회 연결 설정이 필요합니다.";
  if (bank.status === "rejected") return `바로빌에서 조회를 거절했습니다 (${bank.code}).`;
  return "바로빌에 연결하지 못했습니다.";
}

const dateTime = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "short", timeStyle: "short" });
const bankMoney = new Intl.NumberFormat("ko-KR");
const transactionStatus = { dues: "연회비 확인", conference: "학술대회 입금 확인",
  review: "사무국 확인 필요", historical: "자동 처리 시작 전", recorded: "수집 완료" };

function SyncSummary({ sync }) {
  const { state, rows, counts } = sync;
  return <>
    <h2>바로빌 자동 수집</h2>
    <p>10분마다 조회합니다. {state?.last_success_at ? `최근 조회 ${dateTime.format(new Date(state.last_success_at))}` : "첫 조회를 기다리고 있습니다."}</p>
    {state?.status === "error" && <p role="status">최근 조회에 실패했습니다. 다음 주기에 다시 시도합니다.</p>}
    <p>연회비 확인 {counts.dues || 0}건 · 학술대회 입금 확인 {counts.conference || 0}건 · 사무국 확인 필요 {counts.review || 0}건</p>
    {!!rows.length && <details>
      <summary>최근 입출금 내역 {rows.length}건</summary>
      <div className="memberRosterScroll">
        <table className="memberRosterTable">
          <thead><tr><th scope="col">거래 일시</th><th scope="col">통장 표시</th><th scope="col">입금</th><th scope="col">출금</th><th scope="col">처리 결과</th></tr></thead>
          <tbody>{rows.map((row, index) => <tr key={index}>
            <td>{dateTime.format(new Date(row.occurred_at))}</td><td>{row.remark || "—"}</td>
            <td>{row.deposit ? `${bankMoney.format(row.deposit)}원` : "—"}</td>
            <td>{row.withdrawal ? `${bankMoney.format(row.withdrawal)}원` : "—"}</td>
            <td>{transactionStatus[row.status]}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </details>}
  </>;
}

export default function BarobillCheck({ initialSync }) {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState(null);
  async function check() {
    setPending(true);
    setResult(null);
    try {
      const response = await fetch("/api/admin/bank/barobill", { cache: "no-store" });
      if (!response.ok) throw new Error();
      setResult(await response.json());
    } catch {
      setResult({ error: true });
    } finally {
      setPending(false);
    }
  }

  return <section className="box" aria-label="바로빌 연동 확인">
    <SyncSummary sync={result?.sync || initialSync} />
    <button type="button" disabled={pending} onClick={check}>
      {pending ? "확인 중…" : "바로빌 연결 확인"}
    </button>
    <div aria-live="polite">
      {result?.error && <p>바로빌 연결 상태를 확인하지 못했습니다.</p>}
      {result?.bank && <>
        <p>{result.mode === "test" ? "테스트 서버 · " : result.mode === "production" ? "운영 서버 · " : ""}{bankMessage(result.bank)}</p>
        {result.sms.status === "checked"
          ? <p>문자 권한 코드 {result.sms.authorization} · 발신번호 확인 코드 {result.sms.sender}</p>
          : <p>{result.sms.status === "setup" ? "문자 발신 설정이 필요합니다." : "문자 권한을 조회하지 못했습니다."}</p>}
      </>}
    </div>
  </section>;
}
