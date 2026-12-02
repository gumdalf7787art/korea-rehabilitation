import { conferenceFeeLabel } from "../../../lib/conference-registration";

const dayFormat = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  dateStyle: "long",
});

export function receiptDay(value) {
  return value ? dayFormat.format(new Date(value)) : "기록 없음";
}

function PaymentReceipt({ title, member, payment, fields, sealSrc, heading: Heading = "h2" }) {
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
        {sealSrc && <img src={sealSrc} alt="대한재활의학과의사회 직인" width="83" height="85" />}
      </div>
    </section>
  );
}

const memberSeal = (kind, id) => `/member/receipt/${kind}/${encodeURIComponent(id)}/seal`;

export function DuesReceipt({ member, payment, heading }) {
  const fields = [
    ["납부 항목", payment.year + "년 연회비"],
    ["납부 금액", conferenceFeeLabel(payment.amount)],
    ["납부일", receiptDay(payment.paid_at)],
    ["확인일", receiptDay(payment.confirmed_at)],
  ];
  return <PaymentReceipt title="연회비 납부 영수증" sealSrc={memberSeal("dues", payment.id)}
    {...{ member, payment, fields, heading }} />;
}

export function EventReceipt({ member, payment, heading, guest = false, sealSrc }) {
  const fields = [
    ["학술대회", payment.title],
    ["납부 금액", conferenceFeeLabel(payment.fee)],
    ["입금 확인일", receiptDay(payment.paid_at)],
  ];
  return <PaymentReceipt title={guest ? "학술대회 등록 영수증" : "학술대회 등록비 납부 영수증"}
    sealSrc={guest ? sealSrc : memberSeal("event", payment.id)} {...{ member, payment, fields, heading }} />;
}
