import Link from "next/link";
import { notFound } from "next/navigation";
import {
  currentMember,
  dateKR,
  portalEnv,
  timestamp,
} from "../../../../lib/portal";
import { Frame } from "../../ui";
import ConferenceApplication from "../../../conference-application";
import ConferenceContent from "../../../conference-content";
import { conferenceFeeSummary, readConferenceSettings, unlimitedConferenceCapacity } from "../../../../lib/conference-registration";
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
  const now = timestamp(),
    priority = Boolean(
      !event.is_test && event.priority_opens_at &&
        event.priority_opens_at <= now &&
        now < event.opens_at,
    ),
    open = !event.is_test && event.opens_at <= now && event.closes_at > now;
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
  return (
    <Frame title={event.title} description={event.location}>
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
            {settings?.registrationPeriod?.start === false ? "공개 즉시" : dateKR(event.opens_at)} ~ {settings?.registrationPeriod?.end === false ? "행사 종료 시" : dateKR(event.closes_at)}
          </dd>
          <dt>등록 대상</dt>
          <dd>{event.members_only ? "정회원" : settings?.allowGuests ? "회원과 비회원" : "가입 회원"}</dd>
          <dt>등록비</dt>
          <dd>{conferenceFeeSummary(settings, event.fee)}</dd>
          {event.capacity !== unlimitedConferenceCapacity && <>
            <dt>잔여 좌석</dt>
            <dd>{Math.max(0, event.capacity - event.taken)} / {event.capacity}석</dd>
          </>}
        </dl>
        {event.content_blocks ? <ConferenceContent blocks={JSON.parse(event.content_blocks)} />
          : event.description && <p className="body">{event.description}</p>}
      </section>
      <ConferenceApplication event={event} note={(await searchParams).note} />
      <div className="actions">
        <Link href="/member">내 등록 확인</Link>
        <Link href={"/member/documents?event=" + encodeURIComponent(id)}>
          행사 자료
        </Link>
      </div>
    </Frame>
  );
}
