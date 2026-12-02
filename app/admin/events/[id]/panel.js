import { notFound } from "next/navigation";
import Link from "next/link";
import { portalEnv, requireStaff } from "../../../../lib/portal";
import { managementUrl } from "../../management-url";
import EventForm from "../../event-form";
export default async function EditEvent({ id }) {
  await requireStaff();
  const { DB } = await portalEnv();
  const e = await DB.prepare("SELECT * FROM events WHERE id=?")
    .bind(id)
    .first();
  if (!e) notFound();
  return (
    <>
      <h2>행사 수정·복제</h2>
      <p>기존 신청자의 등록비는 신청 당시 금액을 유지합니다. 정원을 늘리면 접수 중인 행사의 대기자가 순서대로 등록됩니다.</p>
      <section className="box">
        <EventForm event={e} />
      </section>
      <Link href={managementUrl("events", { conference: e.id })}>행사 관리로 돌아가기</Link>
    </>
  );
}
