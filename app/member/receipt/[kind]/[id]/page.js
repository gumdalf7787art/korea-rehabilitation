import { notFound } from "next/navigation";
import Link from "next/link";
import PrintReceipt from "./print-receipt";
import { DuesReceipt, EventReceipt } from "../../payment-receipt";
import { getEventPayment } from "../../../../../lib/event-payment";
import {
  portalEnv,
  requireMember,
  dateKR,
} from "../../../../../lib/portal";
export const metadata = { title: "회원 확인서" };
export default async function Receipt({ params }) {
  const { kind, id } = await params,
    user = await requireMember("/member/receipt/" + kind + "/" + id),
    { DB } = await portalEnv();
  if (!["dues", "event", "attend"].includes(kind)) notFound();
  if (kind !== "attend") {
    const dues = kind === "dues";
    const payment = dues
      ? await DB.prepare("SELECT id,amount,year,paid_at,confirmed_at,is_test FROM member_dues_records WHERE id=? AND member_id=?").bind(id, user.id).first()
      : await getEventPayment(DB, id, user.id);
    if (!payment?.paid_at) notFound();
    const Document = dues ? DuesReceipt : EventReceipt;
    return (
      <article className="portal receipt paymentReceiptPage">
        <Link href={dues ? "/member?view=dues" : "/member?view=registrations"} className="crumb">
          {dues ? "연회비 납부 내역" : "학술대회 등록 내역"}
        </Link>
        <Document member={user} payment={payment} heading="h1" />
        <div className="actions"><PrintReceipt /></div>
      </article>
    );
  }
  const row = await DB.prepare(
    "SELECT r.attended_at,e.title FROM registrations r JOIN events e ON e.id=r.event_id WHERE r.id=? AND r.member_id=? AND r.status='registered'",
  ).bind(id, user.id).first();
  if (!row?.attended_at) notFound();
  return (
    <article className="portal receipt">
      <Link href="/member" className="crumb">
        마이페이지
      </Link>
      <h1>학술행사 참가확인서</h1>
      <section className="box">
        <h2>대한재활의학과의사회</h2>
        <dl>
          <dt>성명</dt>
          <dd>{user.name}</dd>
          <dt>소속</dt>
          <dd>{user.organization}</dd>
          <dt>항목</dt>
          <dd>{row.title}</dd>
          <dt>확인일</dt>
          <dd>{dateKR(row.attended_at)}</dd>
          <dt>확인 번호</dt>
          <dd>{id}</dd>
        </dl>
        <p>위 회원의 학술행사 참가를 확인합니다.</p>
      </section>
      <div className="actions"><PrintReceipt /></div>
    </article>
  );
}
