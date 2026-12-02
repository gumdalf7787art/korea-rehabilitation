"use client";

import { useActionState } from "react";
import { Field } from "../../member/ui";
import MemberRecordDialog from "../../member/receipt/member-record-dialog";
import { EventReceipt } from "../../member/receipt/payment-receipt";
import { lookupRegistrations } from "./actions";

const eventDate = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric",
});

function registrationStatus({ status, paid, has_fee }) {
  if (status === "cancelled") return "신청 취소";
  if (status === "waiting") return "대기 신청";
  if (!has_fee) return "등록 완료";
  return paid ? "등록 완료 · 입금 확인 완료" : "등록 완료 · 입금 확인 전";
}

export default function LookupForm() {
  const [result, lookup, pending] = useActionState(lookupRegistrations, null);
  return (
    <section className="box conferenceLookupBox" aria-labelledby="conference-lookup-heading">
      <h2 id="conference-lookup-heading">내 등록 확인</h2>
      <form action={lookup} className="stack">
        <div className="pair">
          <Field title="성명" name="name" autoComplete="name" maxLength={80} required />
          <Field title="휴대전화" name="phone" type="tel" autoComplete="tel" maxLength={32}
            placeholder="010-1234-5678" required />
        </div>
        <button disabled={pending}>{pending ? "조회 중…" : "등록 내역 확인"}</button>
      </form>
      <details>
        <summary>등록 확인 코드로 조회</summary>
        <form action={lookup} className="stack">
          <input type="hidden" name="method" value="code" />
          <Field title="등록 확인 코드" name="code" autoComplete="off" spellCheck={false} maxLength={36} required />
          <button className="secondary" disabled={pending}>코드 확인</button>
        </form>
      </details>
      <div aria-live="polite" aria-busy={pending}>
        {!pending && result?.message && <p className="notice">{result.message}</p>}
        {!pending && result?.results && <>
          <h3>조회 결과</h3>
          <ul className="rows">
            {result.results.map((registration, index) => {
              const start = eventDate.format(new Date(registration.starts_at));
              const end = eventDate.format(new Date(registration.ends_at));
              return <li key={index}>
                <strong>{registration.title}</strong>
                <div className="conferenceLookupResult">
                  <span>{start === end ? start : `${start} ~ ${end}`}</span>
                  <span className="pill">{registrationStatus(registration)}</span>
                </div>
                {registration.receipt && <div className="conferenceLookupReceipt">
                  <MemberRecordDialog receipt={
                    <EventReceipt member={registration.receipt.payer} payment={registration.receipt.payment}
                      guest sealSrc={result.sealSrc} />
                  } />
                </div>}
              </li>;
            })}
          </ul>
        </>}
      </div>
    </section>
  );
}
