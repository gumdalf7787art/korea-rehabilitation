import Link from "next/link";
import { notFound } from "next/navigation";
import {
  currentMember,
  dateKR,
  portalEnv,
  qualified,
  timestamp,
} from "../../../../lib/portal";
import { enroll, cancelRegistration } from "../../actions";
import { Field, Frame, Note, statusName } from "../../ui";
import ConferenceContent from "../../../conference-content";
import { conferenceFeeLabel, conferenceFeeSummary, conferenceFields, readConferenceSettings } from "../../../../lib/conference-registration";
export default async function Event({ params, searchParams }) {
  const { id } = await params,
    { DB } = await portalEnv(),
    member = await currentMember();
  const event = await DB.prepare(
    `SELECT e.*,(SELECT COUNT(*) FROM registrations WHERE event_id=e.id AND status='registered') AS taken
     FROM events e WHERE id=? AND ((published=1 AND is_test=0) OR
       (is_test=1 AND EXISTS (SELECT 1 FROM registrations WHERE event_id=e.id AND member_id=?)))`,
  )
    .bind(id, member?.id ?? null)
    .first();
  if (!event) notFound();
  const settings = readConferenceSettings(event.registration_settings);
  const reg = member
    ? await DB.prepare(
        "SELECT * FROM registrations WHERE event_id=? AND member_id=?",
      )
        .bind(id, member.id)
        .first()
    : null;
  const now = timestamp(),
    priority = Boolean(
      !event.is_test && event.priority_opens_at &&
        event.priority_opens_at <= now &&
        now < event.opens_at,
    ),
    open =
      !event.is_test && (event.opens_at <= now || (priority && qualified(member))) &&
      event.closes_at > now,
    active = reg && reg.status !== "cancelled",
    path = "/member/events/" + id;
  const status = event.is_test ? "테스트 등록" : priority
    ? "정회원 우선등록"
    : now < event.opens_at
      ? "접수 예정"
      : now >= event.ends_at
        ? "행사 종료"
        : !open
          ? "접수 마감"
          : event.taken >= event.capacity
            ? "대기 접수"
            : "접수 중";
  const profile = settings && member && open && !active && (!event.members_only || qualified(member))
    ? await DB.prepare("SELECT name,license_number,organization,mobile_phone,email FROM members WHERE id=?").bind(member.id).first()
    : null;
  const values = {
    name: profile?.name, license: /^\d+$/.test(profile?.license_number || "") ? profile.license_number : "",
    organization: profile?.organization, phone: profile?.mobile_phone, email: profile?.email,
  };
  return (
    <Frame title={event.title} description={event.location}>
      <Note code={(await searchParams).note} />
      <section className="box">
        <span className="pill">{status}</span>
        <dl>
          <dt>행사 일정</dt>
          <dd>
            {dateKR(event.starts_at)} ~ {dateKR(event.ends_at)}
          </dd>
          {event.priority_opens_at && (
            <>
              <dt>정회원 우선등록 시작</dt>
              <dd>{dateKR(event.priority_opens_at)}</dd>
            </>
          )}
          <dt>일반 신청 기간</dt>
          <dd>
            {dateKR(event.opens_at)} ~ {dateKR(event.closes_at)}
          </dd>
          <dt>등록 대상</dt>
          <dd>{event.members_only ? "정회원" : "가입 회원"}</dd>
          <dt>등록비</dt>
          <dd>{conferenceFeeSummary(settings, event.fee)}</dd>
          <dt>잔여 좌석</dt>
          <dd>
            {Math.max(0, event.capacity - event.taken)} / {event.capacity}석
          </dd>
        </dl>
        {event.content_blocks ? <ConferenceContent blocks={JSON.parse(event.content_blocks)} />
          : event.description && <p className="body">{event.description}</p>}
        {active ? (
          <>
            <p className="notice">
              내 신청 상태 · {statusName[reg.status]}
              {reg.status === "waiting"
                ? " (취소 좌석 발생 시 접수 순서대로 등록)"
                : " "}
              {reg.fee > 0 && reg.status === "registered"
                ? reg.paid_at
                  ? " · 입금 확인"
                  : " · 입금 확인 전"
                : ""}
            </p>
            {reg.registration_category && <p>등록 구분 {reg.registration_category} · 등록비 {conferenceFeeLabel(reg.fee)}</p>}
            {open && !reg.paid_at && !reg.attended_at && (
              <form action={cancelRegistration}>
                <input type="hidden" name="event" value={id} />
                <button className="secondary">신청 취소</button>
              </form>
            )}
            {reg.paid_at && <Link href="/member/consult">취소·환불 문의</Link>}
          </>
        ) : open ? (
          member ? (
            event.members_only && !qualified(member) ? (
              <p>
                정회원 전용 행사입니다.{" "}
                <Link href="/member">회원 상태 확인</Link>
              </p>
            ) : (
              <form action={enroll} className="stack">
                <input type="hidden" name="event" value={id} />
                {settings && <>
                  <input type="hidden" name="event_version" value={event.updated_at} />
                  <div className="pair">
                    {conferenceFields.filter(({ key }) => settings.fields[key] !== "off")
                      .map(({ key, label, max, ...props }) => (
                        <Field key={key} title={label + (settings.fields[key] === "required" ? " (필수)" : "")}
                          name={"applicant_" + key} defaultValue={values[key] || ""} required={settings.fields[key] === "required"}
                          maxLength={max} {...props} />
                      ))}
                    <Field title="등록 구분">
                      <select name="registration_category" required defaultValue={settings.categories.length === 1 ? "0" : ""}>
                        <option value="" disabled>등록 구분을 선택하세요</option>
                        {settings.categories.map(({ label, fee }, index) => (
                          <option key={label} value={index}>{label} · {conferenceFeeLabel(fee)}</option>
                        ))}
                      </select>
                    </Field>
                  </div>
                </>}
                <div><button>
                  {event.taken >= event.capacity ? "대기 신청" : "참가 신청"}
                </button></div>
              </form>
            )
          ) : (
            <Link
              className="action"
              href={"/member/login?next=" + encodeURIComponent(path)}
            >
              로그인하고 신청
            </Link>
          )
        ) : priority && !member ? (
          <Link
            className="action"
            href={"/member/login?next=" + encodeURIComponent(path)}
          >
            정회원 로그인
          </Link>
        ) : null}
      </section>
      <div className="actions">
        <Link href="/member">내 등록 확인</Link>
        <Link href={"/member/documents?event=" + encodeURIComponent(id)}>
          행사 자료
        </Link>
      </div>
    </Frame>
  );
}
