"use client";

import { useActionState } from "react";
import { conferenceFeeLabel } from "../../../lib/conference-registration";
import { Field } from "../../member/ui";
import MemberRecordDialog from "../../member/receipt/member-record-dialog";
import { EventReceipt } from "../../member/receipt/payment-receipt";
import { lookupRegistrations } from "./actions";

const eventDate = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric",
});

function registrationStatus({ status, paid, fee }) {
  if (status === "cancelled") return "신청 취소";
  if (status === "waiting") return "대기 신청";
  if (!fee) return "등록 완료";
  return paid ? "등록 완료 · 입금 완료" : "등록 완료 · 입금 확인 전";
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
                <dl className="conferenceLookupDetails">
                  {registration.applicant.map(([label, value]) => (
                    <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                  ))}
                  {registration.category && <div><dt>등록 구분</dt><dd>{registration.category}</dd></div>}
                  <div><dt>등록비</dt><dd>{conferenceFeeLabel(registration.fee)}</dd></div>
                </dl>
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
