import Link from "next/link";
import { currentMember, dateKR, id, portalEnv, qualified, timestamp } from "../lib/portal";
import { conferenceFeeLabel, conferenceFields, readConferenceSettings } from "../lib/conference-registration";
import { guestRegistration } from "../lib/conference-confirmation";
import { cancelRegistration, confirmGuestConference, enroll } from "./member/actions";
import { Field, Note } from "./member/ui";
import ConferenceResultDialog, { ConferenceCode } from "./conference-result-dialog";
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

function RegistrationResult({ event, registration, member, inDialog = false }) {
  const waiting = registration.status === "waiting";
  return (
    <>
      <dl className="conferenceResultFacts">
        {inDialog && <>
          <div><dt>학술대회</dt><dd>{event.title}</dd></div>
          <div><dt>행사 일정</dt><dd>{dateKR(event.starts_at)} ~ {dateKR(event.ends_at)}</dd></div>
        </>}
        {registration.registration_category && <div><dt>등록 구분</dt><dd>{registration.registration_category}</dd></div>}
        <div><dt>등록비</dt><dd>{conferenceFeeLabel(registration.fee)}</dd></div>
        {registration.fee > 0 && !waiting && <div><dt>입금 상태</dt><dd>{registration.paid_at ? "입금 확인 완료" : "입금 확인 전"}</dd></div>}
      </dl>
      {waiting ? <p>좌석이 나면 신청 순서대로 등록됩니다.</p>
        : registration.fee > 0 && !registration.paid_at ? <PaymentInstructions />
        : inDialog && registration.fee === 0 ? <p><strong>납부 방법</strong> 무료 등록입니다.</p> : null}
      {member ? (
        <p>신청 결과 및 입금 확인은 <Link href="/member?view=registrations">마이페이지</Link>에서 확인 가능합니다.</p>
      ) : (
        <>
          <ConferenceCode code={registration.id} />
          <p>이 페이지의 비회원 등록 확인에서 코드로 신청 결과와 입금 상태를 확인할 수 있습니다.</p>
        </>
      )}
    </>
  );
}

function GuestLookup({ eventId, returnTo, note }) {
  return (
    <details className="conferenceGuestLookup" open={note === "guestNotFound" || undefined}>
      <summary>비회원 등록 확인</summary>
      <form action={confirmGuestConference} className="stack">
        <input type="hidden" name="event" value={eventId} />
        <input type="hidden" name="return_to" value={returnTo} />
        <Field title="등록 확인 코드" name="confirmation_code" autoComplete="off"
          spellCheck={false} required maxLength={36} />
        <div><button type="submit" className="secondary">신청 결과 확인</button></div>
      </form>
    </details>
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
  const reg = member
    ? await DB.prepare("SELECT status,fee,paid_at,attended_at,registration_category FROM registrations WHERE event_id=? AND member_id=?")
      .bind(event.id, member.id).first()
    : await guestRegistration(DB, event.id);
  const active = reg && reg.status !== "cancelled";
  const heading = reg?.status === "waiting" ? "학술대회 대기 신청 완료" : "학술대회 등록 완료";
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
      <h2 id="conference-registration-heading" tabIndex={-1}>학술대회 등록</h2>
      {note !== "registered" && <Note code={note} />}
      {active ? <>
        <h3 className="conferenceResultHeading">{heading}</h3>
        <RegistrationResult event={event} registration={reg} member={member} />
        {note === "registered" && <ConferenceResultDialog heading={heading}>
          <RegistrationResult event={event} registration={reg} member={member} inDialog />
        </ConferenceResultDialog>}
        {member && open && !reg.paid_at && !reg.attended_at && (
          <form action={cancelRegistration}>
            <input type="hidden" name="event" value={event.id} />
            <input type="hidden" name="return_to" value={returnTo} />
            <button className="secondary">신청 취소</button>
          </form>
        )}
        {member && reg.paid_at && <Link href="/member/consult">취소·환불 문의</Link>}
      </> : needsLogin && (open || priority) ? (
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
      {!member && (settings?.allowGuests || reg) && <GuestLookup eventId={event.id} returnTo={returnTo} note={note} />}
    </section>
  );
}
