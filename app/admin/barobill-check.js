"use client";

import { useState } from "react";

function bankMessage(bank) {
  if (bank.status === "ok") return `${bank.date} 입출금 내역 ${bank.count.toLocaleString("ko-KR")}건`;
  if (bank.status === "setup") return "계좌조회 연결 설정이 필요합니다.";
  if (bank.status === "rejected") return `바로빌에서 조회를 거절했습니다 (${bank.code}).`;
  return "바로빌에 연결하지 못했습니다.";
}

export default function BarobillCheck() {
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
