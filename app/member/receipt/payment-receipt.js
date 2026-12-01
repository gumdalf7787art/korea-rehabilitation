import { money } from "../../../lib/portal";

const dayFormat = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  dateStyle: "long",
});

export function receiptDay(value) {
  return value ? dayFormat.format(new Date(value)) : "기록 없음";
}

function PaymentReceipt({ title, member, payment, fields, kind, heading: Heading = "h2" }) {
  const entries = [
    ["성명", member.name],
    ["소속", member.organization || "—"],
    ...fields,
    ["확인 번호", payment.id],
  ];
  return (
    <section className="paymentReceipt">
      <Heading>{title}</Heading>
      {!!payment.is_test && <p className="receiptTest">테스트용 · 실제 납부 증빙으로 사용할 수 없습니다.</p>}
      <dl>
        {entries.map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
      <p>{payment.is_test ? "영수증 출력 기능을 확인하기 위한 예시입니다." : "위 금액의 납부를 확인합니다."}</p>
      <div className="paymentReceiptIssuer">
        <strong>대한재활의학과의사회</strong>
        <img src={`/member/receipt/${kind}/${encodeURIComponent(payment.id)}/seal`} alt="대한재활의학과의사회 직인" width="83" height="85" />
      </div>
    </section>
  );
}

export function DuesReceipt({ member, payment, heading }) {
  const fields = [
    ["납부 항목", payment.year + "년 연회비"],
    ["납부 금액", money(payment.amount)],
    ["납부일", receiptDay(payment.paid_at)],
    ["확인일", receiptDay(payment.confirmed_at)],
  ];
  return <PaymentReceipt title="연회비 납부 영수증" kind="dues" {...{ member, payment, fields, heading }} />;
}

export function EventReceipt({ member, payment, heading }) {
  const fields = [
    ["학술대회", payment.title],
    ["납부 금액", money(payment.fee)],
    ["입금 확인일", receiptDay(payment.paid_at)],
  ];
  return <PaymentReceipt title="학술대회 등록비 납부 영수증" kind="event" {...{ member, payment, fields, heading }} />;
}
