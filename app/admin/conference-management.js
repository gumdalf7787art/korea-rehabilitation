import Link from "next/link";
import { ArrowRight, CalendarCheck, CalendarClock, CalendarPlus, ChevronRight, Download, FileText, MessageSquare, Users } from "lucide-react";
import { dateKR, money, timestamp } from "../../lib/portal";
import {
  conferenceRosterPageSize as per, getConferenceRoster, getConferenceTrend,
  getManagedConference, getReminderTargets, listManagedConferences,
} from "../../lib/conference-management";
import { readConferenceSettings } from "../../lib/conference-registration";
import { Empty, Field, statusName } from "../member/ui";
import { confirmRegistration } from "./actions";
import { conferenceTrendFilters, managementUrl } from "./management-url";
import ConferenceTrend from "./conference-trend";
import EventForm from "./event-form";
import HandoutManagement from "./handouts/panel";
import "./conference-management.css";

const sectionNames = { new: "새 학술대회 등록", active: "진행 중인 학술대회", closed: "마감된 행사", handouts: "학술대회 강의안 관리" };
const icons = { new: CalendarPlus, active: CalendarClock, closed: CalendarCheck, handouts: FileText };
const url = (params) => managementUrl("events", params);
const isClosed = (event, now) => event.closes_at <= now || event.ends_at <= now;

function eventStatus(event, now) {
  if (event.ends_at <= now) return "행사 종료";
  if (event.closes_at <= now) return "접수 마감";
  if (!event.published) return "비공개";
  if (event.opens_at <= now) return "접수 중";
  if (event.priority_opens_at && event.priority_opens_at <= now) return "우선 접수 중";
  return "접수 예정";
}

function ConferenceNavigation({ section }) {
  return (
    <nav className="conferenceManagementNav" aria-label="학술대회 관리 메뉴">
      {Object.entries(sectionNames).map(([key, title]) => {
        const Icon = icons[key];
        return <Link key={key} href={url({ section: key })} className="conferenceManagementTile"
          aria-current={section === key ? "page" : undefined}>
          <Icon size={23} aria-hidden="true" /><strong>{title}</strong><ChevronRight size={17} aria-hidden="true" />
        </Link>;
      })}
    </nav>
  );
}

function Pager({ page, more, params }) {
  if (page === 1 && !more) return null;
  return (
    <nav className="actions" aria-label="목록 페이지">
      {page > 1 && <Link href={url({ ...params, p: page - 1 })}>이전</Link>}
      <span>{page}페이지</span>
      {more && <Link href={url({ ...params, p: page + 1 })}>다음</Link>}
    </nav>
  );
}

async function EventList({ db, section, off, now }) {
  const events = await listManagedConferences(db, section, now, per + 1, off);
  return (
    <section className="box">
      <h2>{sectionNames[section]}</h2>
      {events.length ? <ul className="rows conferenceAdminList">
        {events.slice(0, per).map((event) => <li key={event.id}>
          <div><strong>{event.title}</strong><p className="muted">{dateKR(event.starts_at)} · {eventStatus(event, now)}</p></div>
          <Link className="action secondary" href={url({ conference: event.id })}>행사 관리 <ArrowRight size={16} aria-hidden="true" /></Link>
        </li>)}
      </ul> : <Empty>{section === "closed" ? "마감된 행사가 없습니다." : "진행 중이거나 접수 예정인 행사가 없습니다."}</Empty>}
      <Pager page={off / per + 1} more={events.length > per} params={{ section }} />
    </section>
  );
}

function ConferenceSummary({ event, now, pane, unpaid, trend }) {
  const schedule = readConferenceSettings(event.registration_settings)?.registrationPeriod;
  return (
    <section className="box conferenceAdminSummary" aria-labelledby="conference-admin-title">
      <div className="conferenceAdminHeader">
        <div>
          <span className="pill">{eventStatus(event, now)}</span>
          <h2 id="conference-admin-title">{event.title}</h2>
          <p className="muted">{dateKR(event.starts_at)} ~ {dateKR(event.ends_at)}{event.location && " · " + event.location}</p>
          <p className="muted">접수 기간 {schedule?.start === false ? "공개 시" : dateKR(event.opens_at)}
            {" ~ "}{schedule?.end === false ? "행사 종료 시" : dateKR(event.closes_at)}</p>
        </div>
        <div className="actions">
          {Boolean(event.published) && <Link href={"/education/event/" + encodeURIComponent(event.id)}>공개 페이지</Link>}
          <Link href={url({ event: event.id })}>수정·복제</Link>
        </div>
      </div>
      <dl className="conferenceAdminMetrics">
        <div><dt>접수 인원</dt><dd>{event.received.toLocaleString("ko-KR")}명</dd></div>
        <div><dt>납부 완료 인원</dt><dd>{event.paid.toLocaleString("ko-KR")}명</dd></div>
        <div><dt>미납 인원</dt><dd>{event.unpaid.toLocaleString("ko-KR")}명</dd></div>
      </dl>
      <div className="actions conferenceAdminActions">
        <Link className="action" href={"/admin/desk/"+encodeURIComponent(event.id)}>QR등록 페이지</Link>
        <Link className="action" href={url({ conference: event.id, pane: "roster", ...trend })} aria-current={pane === "roster" && !unpaid ? "page" : undefined}>
          <Users size={17} aria-hidden="true" /> 등록 명부 보기
        </Link>
        <Link className="action secondary" href={url({ conference: event.id, pane: "reminder", ...trend })} aria-current={pane === "reminder" ? "page" : undefined}>
          <MessageSquare size={17} aria-hidden="true" /> 미납 회원에게 납부 알림 문자 발송
        </Link>
      </div>
    </section>
  );
}

async function ReminderPreview({ db, event, trend }) {
  const targets = await getReminderTargets(db, event.id);
  return (
    <section className="box conferenceReminder" aria-labelledby="conference-reminder-title">
      <h3 id="conference-reminder-title">납부 알림 문자</h3>
      <p>미납 신청 {targets.total}건 · 수신 번호 {targets.recipients}개{targets.missing > 0 && ` · 유효한 휴대전화가 없는 신청 ${targets.missing}건`}</p>
      <p className="muted">납부가 확인되지 않은 유료 등록을 기준으로 같은 번호는 한 번만 집계합니다.</p>
      <div className="conferenceReminderMessage">
        <strong>문자 미리보기</strong>
        <p>[대한재활의학과의사회] {event.title} 등록비 납부가 아직 확인되지 않았습니다. 이미 납부하셨다면 입금 확인까지 기다려 주세요.</p>
      </div>
      <div className="actions">
        <Link href={url({ conference: event.id, pane: "roster", filter: "unpaid", ...trend })} className="action secondary">미납 명부 보기</Link>
        <button type="button" disabled>문자 발송</button>
      </div>
      <p className="muted">문자 발송 서비스 연결 후 발송할 수 있습니다.</p>
    </section>
  );
}

function TrendFields({ trend }) {
  return Object.entries(trend).map(([key, value]) => <input type="hidden" key={key} name={key} value={value} />);
}

function RosterRow({ row, event, now, off, query, unpaid, trend }) {
  const isUnpaid = row.status === "registered" && row.fee > 0 && !row.paid_at;
  const canAttend = row.has_ticket && !row.attended_at && event.starts_at <= now;
  return (
    <li>
      <div className="conferenceRosterRowHead">
        <div><strong>{row.ordinal}. {row.name}</strong><p className="muted">접수 {dateKR(row.created_at)}</p></div>
        <div className="conferenceRosterBadges">
          <span className="pill">{statusName[row.status]}</span>
          {isUnpaid && <span className="pill conferenceRosterUnpaid">미납</span>}
          {Boolean(row.paid_at) && <span className="pill">납부 완료</span>}
        </div>
      </div>
      <dl className="conferenceRosterDetails">
        {[["휴대전화", row.phone], ["의사면허번호", row.license], ["소속", row.organization], ["이메일", row.email],
          ["등록 구분", row.registration_category], ["등록비", money(row.fee)],
          ["입금 확인", row.paid_at && dateKR(row.paid_at)], ["입장 시간", row.attended_at && dateKR(row.attended_at)], ["퇴소 시간", row.departed_at && dateKR(row.departed_at)],
          ["QR 문자", row.has_ticket && (row.qr_sms==="sent"?"발송 접수":row.qr_sms==="failed"?"발송 실패":row.qr_sms?"발송 결과 확인 필요":"미발송")]]
          .filter(([, value]) => value).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      {(isUnpaid || canAttend || row.has_ticket) ? <form action={confirmRegistration} className="actions">
        <input type="hidden" name="registration" value={row.id} />
        <input type="hidden" name="conference" value={event.id} />
        <input type="hidden" name="filter" value={unpaid ? "unpaid" : ""} />
        <input type="hidden" name="q" value={query} />
        <input type="hidden" name="p" value={off / per + 1} />
        <TrendFields trend={trend} />
        {isUnpaid && <button name="type" value="paid">입금 확인</button>}
        {Boolean(row.has_ticket) && (!row.qr_sms || row.qr_sms==="failed") && <button name="type" value="ticket">QR 문자 보내기</button>}
        {Boolean(canAttend) && <button name="type" value="attended" className="secondary">출석 확인</button>}
      </form> : null}
    </li>
  );
}

async function ConferenceRoster({ db, event, now, query, off, unpaid, trend }) {
  const rows = await getConferenceRoster(db, event.id, query, unpaid, off);
  const params = { conference: event.id, pane: "roster", ...trend };
  return (
    <section className="box" aria-labelledby="conference-roster-title">
      <h3 id="conference-roster-title">등록 명부</h3>
      <div className="conferenceRosterToolbar">
        <nav className="actions conferenceRosterFilters" aria-label="명부 필터">
          <Link href={url(params)} aria-current={!unpaid ? "page" : undefined}>전체 신청</Link>
          <Link href={url({ ...params, filter: "unpaid" })} aria-current={unpaid ? "page" : undefined}>미납만 보기</Link>
        </nav>
        <a className="action conferenceRosterDownload"
          href={`/api/admin/conferences/${encodeURIComponent(event.id)}/roster?view=${unpaid ? "unpaid" : "all"}`}
          download>
          <Download size={16} aria-hidden="true" /> {unpaid ? "미납 명부 엑셀 다운로드" : "전체 명부 엑셀 다운로드"}
        </a>
      </div>
      <form action="/member" className="conferenceRosterSearch">
        <input type="hidden" name="view" value="manage" />
        <input type="hidden" name="tab" value="events" />
        <input type="hidden" name="conference" value={event.id} />
        <input type="hidden" name="pane" value="roster" />
        {unpaid && <input type="hidden" name="filter" value="unpaid" />}
        <TrendFields trend={trend} />
        <Field name="q" title="성명·접수번호·휴대전화·의사면허번호" defaultValue={query} maxLength={120} />
        <button>검색</button>
        {query && <Link href={url({ ...params, ...(unpaid && { filter: "unpaid" }) })}>검색 지우기</Link>}
      </form>
      {rows.length ? <ol className="rows conferenceRosterRows">
        {rows.slice(0, per).map((row) => <RosterRow key={row.id} {...{ row, event, now, off, query, unpaid, trend }} />)}
      </ol> : <Empty>{query ? "일치하는 신청자가 없습니다." : "표시할 신청자가 없습니다."}</Empty>}
      <Pager page={off / per + 1} more={rows.length > per}
        params={{ ...params, ...(query && { q: query }), ...(unpaid && { filter: "unpaid" }) }} />
    </section>
  );
}

export default async function ConferenceManagement({ db, query: q, off, search }) {
  const now = timestamp();
  const event = typeof q.conference === "string" ? await getManagedConference(db, q.conference) : null;
  const section = event ? (isClosed(event, now) ? "closed" : "active")
    : Object.hasOwn(sectionNames, q.section) ? q.section : "active";
  const pane = typeof q.pane === "string" ? q.pane : "";
  const unpaid = q.filter === "unpaid";
  const trend = conferenceTrendFilters(q);
  const query = search.trim();
  const trendLocation = event && {
    conference: event.id,
    ...(["roster", "reminder"].includes(pane) && { pane }),
    ...(pane === "roster" && {
      ...(unpaid && { filter: "unpaid" }), ...(query && { q: query }), ...(off > 0 && { p: off / per + 1 }),
    }),
  };
  return (
    <div className="conferenceManagement">
      <ConferenceNavigation section={section} />
      {event ? <>
        <p><Link href={url({ section })}>{sectionNames[section]} 목록</Link></p>
        <ConferenceSummary {...{ event, now, pane, unpaid, trend }} />
        {pane === "roster" && <ConferenceRoster {...{ db, event, now, off, unpaid, trend, query }} />}
        {pane === "reminder" && <ReminderPreview {...{ db, event, trend }} />}
        <ConferenceTrend records={await getConferenceTrend(db, event, now, trend)} {...{ event, now, trend }} params={trendLocation} />
      </> : q.conference ? <Empty>관리할 행사를 찾지 못했습니다.</Empty>
        : section === "handouts" ? <HandoutManagement db={db} query={q} />
        : section === "new" ? <section className="box"><h2>{sectionNames.new}</h2><EventForm /></section>
        : <EventList {...{ db, section, off, now }} />}
    </div>
  );
}
