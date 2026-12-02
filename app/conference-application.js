import Link from "next/link";
import { currentMember, dateKR, id, portalEnv, qualified, timestamp } from "../lib/portal";
import { conferenceFeeLabel, conferenceFields, readConferenceSettings } from "../lib/conference-registration";
import { cancelRegistration, enroll } from "./member/actions";
import { Field, Note, statusName } from "./member/ui";
import "./member/portal.css";
import "./conference-application.css";

function PaymentInstructions() {
  return (
    <div className="conferencePayment">
      <h3>납부 방법</h3>
      <p>유료 등록은 아래 계좌로 이체해 주세요.</p>
      <p><strong>KB국민은행 209701-04-525239</strong><br />예금주 대한재활의학과의사회</p>
      <p>문의 <a href="tel:15994897">1599-4897</a> / <a href="mailto:kmreha@naver.com">kmreha@naver.com</a></p>
    </div>
  );
}

export default async function ConferenceApplication({ event, note, publicPage = false }) {
  const { DB } = await portalEnv();
  const member = await currentMember();
  const settings = readConferenceSettings(event.registration_settings);
  const hasPaidOptions = settings ? settings.categories.some(({ fee }) => fee > 0) : event.fee > 0;
  const now = timestamp();
  const priority = event.priority_opens_at && event.priority_opens_at <= now && now < event.opens_at;
  const open = !event.is_test && (event.opens_at <= now || (priority && qualified(member))) && event.closes_at > now;
  const canApply = open && (!event.members_only || qualified(member));
  const reg = member && await DB.prepare("SELECT status,fee,paid_at,attended_at,registration_category FROM registrations WHERE event_id=? AND member_id=?")
    .bind(event.id, member.id).first();
  const active = reg && reg.status !== "cancelled";
  const guestDone = !member && note === "registered";
  const profile = settings && member && canApply && !active
    ? await DB.prepare("SELECT name,license_number,organization,mobile_phone,email FROM members WHERE id=?").bind(member.id).first()
    : null;
  const values = {
    name: profile?.name, license: /^\d+$/.test(profile?.license_number || "") ? profile.license_number : "",
    organization: profile?.organization, phone: profile?.mobile_phone, email: profile?.email,
  };
  const path = "/member/events/" + event.id;
  const returnTo = publicPage ? "education" : "member";
  const needsLogin = !member && (!settings?.allowGuests || event.members_only || priority);

  return (
    <section id="registration" className="conferenceApplication box" aria-labelledby="conference-registration-heading">
      <h2 id="conference-registration-heading">학술대회 등록</h2>
      <Note code={note} />
      {active ? <>
        <p className="notice">
          내 신청 상태 · {statusName[reg.status]}
          {reg.status === "waiting" && " (취소 좌석 발생 시 접수 순서대로 등록)"}
          {reg.fee > 0 && reg.status === "registered" && (reg.paid_at ? " · 입금 확인" : " · 입금 확인 전")}
        </p>
        {reg.registration_category && <p>등록 구분 {reg.registration_category} · 등록비 {conferenceFeeLabel(reg.fee)}</p>}
        {reg.fee > 0 && reg.status === "registered" && !reg.paid_at && <PaymentInstructions />}
        {open && !reg.paid_at && !reg.attended_at && (
          <form action={cancelRegistration}>
            <input type="hidden" name="event" value={event.id} />
            <input type="hidden" name="return_to" value={returnTo} />
            <button className="secondary">신청 취소</button>
          </form>
        )}
        {reg.paid_at && <Link href="/member/consult">취소·환불 문의</Link>}
      </> : guestDone ? (hasPaidOptions && <PaymentInstructions />) : needsLogin && (open || priority) ? (
        <Link className="action" href={"/member/login?next=" + encodeURIComponent(path)}>로그인하고 신청</Link>
      ) : canApply ? (
        <form action={enroll} className="stack">
          <input type="hidden" name="event" value={event.id} />
          <input type="hidden" name="return_to" value={returnTo} />
          {!member && <input type="hidden" name="guest_request" value={id()} />}
          {settings && <>
            <input type="hidden" name="event_version" value={event.updated_at} />
            <div className="pair">
              {conferenceFields.filter(({ key }) => settings.fields[key] !== "off")
                .map(({ key, label, max, ...props }) => (
                  <Field key={key} title={label + (settings.fields[key] === "required" ? " (필수)" : "")}
                    name={"applicant_" + key} defaultValue={values[key] || ""} required={settings.fields[key] === "required"}
                    maxLength={max} {...props} />
                ))}
            </div>
            <fieldset className="conferenceCategories">
              <legend>등록 구분 (필수)</legend>
              {settings.categories.map(({ label, fee }, index) => (
                <label className="conferenceCategoryOption" key={label}>
                  <input type="radio" name="registration_category" value={index} required
                    defaultChecked={settings.categories.length === 1} />
                  <span>{label}</span>
                  <strong>{conferenceFeeLabel(fee)}</strong>
                </label>
              ))}
            </fieldset>
          </>}
          {hasPaidOptions && <PaymentInstructions />}
          <div><button>{event.taken >= event.capacity ? "대기 신청" : "등록하기"}</button></div>
        </form>
      ) : (
        <p className="muted">{open && event.members_only ? "정회원 전용 행사입니다."
          : !event.is_test && event.opens_at > now ? "등록 시작 " + dateKR(event.opens_at) : "등록이 마감됐습니다."}</p>
      )}
    </section>
  );
}
