import Link from "next/link";
import { managementUrl } from "./management-url";
import Banners from "./banners";
import BoardManagement from "./boards";
import ClinicAdmin from "./editor/panel";
import EditEvent from "./events/[id]/panel";

export const primaryManagement = {
  banners: "팝업·알림 배너",
  events: "학술대회 관리",
  boards: "게시판 관리",
};
import {
  dateKR,
  koreaYear,
  money,
  portalEnv,
  requireStaff,
  timestamp,
} from "../../lib/portal";
import { Empty, Field, Note, statusName } from "../member/ui";
import { confirmMemberDues, confirmRegistration, respond, toggleFile, upload } from "./actions";
import { memberProfessionLabel } from "../../lib/member-consent";
import { conferenceFields } from "../../lib/conference-registration";
import EventForm from "./event-form";
const per = 30;
function Pager({ page, more, tab, query, board, kind }) {
  const url = (p) =>
    managementUrl(tab, { p, q: query, ...(board ? { board } : {}), ...(kind ? { kind } : {}) });
  return (
    <nav className="actions" aria-label="목록 페이지">
      {page > 1 && <Link href={url(page - 1)}>이전</Link>}
      <span>{page}페이지</span>
      {more && <Link href={url(page + 1)}>다음</Link>}
    </nav>
  );
}
async function Members({ db, off, query }) {
  const list = await db
    .prepare(
      "SELECT id,name,email,username,organization,nickname,membership_type,profession,specialty,CASE WHEN license_number NOT LIKE 'unlicensed:%' THEN license_number END AS license_number FROM members WHERE withdrawn_at IS NULL AND instr(lower(name||' '||email||' '||organization||' '||coalesce(username,'')),lower(?))>0 ORDER BY created_at DESC LIMIT ? OFFSET ?",
    )
    .bind(query, per + 1, off)
    .all();
  return (
    <>
      <section className="box">
        <h2>가입 회원·연회비 확인</h2>
        <form action="/member"><input type="hidden" name="view" value="manage" />
          <input type="hidden" name="tab" value="members" />
          <Field title="회원 이름·아이디·소속·이메일" name="q" defaultValue={query} />
          <button>회원 검색</button>
        </form>
        <p className="muted">
          회원 정보와 입금 내역을 대조해 연회비를 기록하세요. 같은 연도의 납부 기록은 한 번만 생성됩니다.
        </p>
        {list.results.length ? (
          <ul className="rows">
            {list.results.slice(0, per).map((m) => (
              <li key={m.id}>
                <details>
                  <summary>
                    {[m.name, m.organization, memberProfessionLabel(m), m.specialty].filter(Boolean).join(" · ")}
                  </summary>
                  <p>
                    {[m.username && "아이디 " + m.username, m.email, m.nickname && "닉네임 " + m.nickname, m.license_number && "면허 " + m.license_number].filter(Boolean).join(" · ")}
                  </p>
                  <form action={confirmMemberDues} className="stack">
                    <input type="hidden" name="member" value={m.id} />
                    <Field
                      title="납부 연도"
                      name="year"
                      type="number"
                      required
                      defaultValue={koreaYear()}
                      min={2000}
                      max={koreaYear() + 1}
                    />
                    <Field
                      title="확인한 실납부 금액 (원)"
                      name="amount"
                      type="number"
                      min={1}
                      max={99999999}
                      required
                    />
                    <button>연회비 납부 확인</button>
                  </form>
                </details>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>표시할 회원이 없습니다.</Empty>
        )}
      </section>
      <Pager
        page={off / per + 1}
        more={list.results.length > per}
        tab="members"
        query={query}
      />
    </>
  );
}
function ApplicantDetails({ details }) {
  const submitted = conferenceFields.filter(({ key }) => details[key]);
  return submitted.length ? <dl>{submitted.map(({ key, label }) => (
    <div key={key}><dt>{label}</dt><dd>{details[key]}</dd></div>
  ))}</dl> : <Empty>별도 입력 항목이 없습니다.</Empty>;
}

async function Events({ db, off, query }) {
  const regs = await db
    .prepare(
      `SELECT r.*,coalesce(json_extract(r.applicant_details,'$.name'),m.name,'비회원') AS name,
       CASE WHEN r.applicant_details IS NULL THEN m.email ELSE coalesce(json_extract(r.applicant_details,'$.email'),'') END AS email,
       e.title,e.starts_at FROM registrations r LEFT JOIN members m ON m.id=r.member_id JOIN events e ON e.id=r.event_id
       WHERE instr(lower(e.title||' '||coalesce(json_extract(r.applicant_details,'$.name'),m.name,'비회원')||' '||
       CASE WHEN r.applicant_details IS NULL THEN m.email ELSE coalesce(json_extract(r.applicant_details,'$.email'),'') END),lower(?))>0
       ORDER BY r.created_at DESC LIMIT ? OFFSET ?`,
    )
    .bind(query, per + 1, off)
    .all();
  const events = await db
    .prepare(
      "SELECT id,title,starts_at,published FROM events WHERE is_test=0 ORDER BY starts_at DESC LIMIT 50",
    )
    .all();
  return (
    <>
      <details className="box">
        <summary>새 학술대회 등록</summary>
        <EventForm />
      </details>
      <details className="box">
        <summary>최근 등록 행사 {events.results.length}건</summary>
        <ul className="rows">
          {events.results.map((e) => (
            <li key={e.id}>
              {e.published ? <Link href={"/education/event/" + e.id}>{e.title}</Link> : <strong>{e.title}</strong>} ·{" "}
              {dateKR(e.starts_at)} · {e.published ? "공개" : "비공개"} ·{" "}
              <Link href={managementUrl("events", { event: e.id })}>수정·복제</Link>
            </li>
          ))}
        </ul>
      </details>
      <section className="box">
        <h2>신청자와 출석</h2>
        <form action="/member"><input type="hidden" name="view" value="manage" />
          <input type="hidden" name="tab" value="events" />
          <Field title="행사명·신청자 검색" name="q" defaultValue={query} />
          <button>검색</button>
        </form>
        {regs.results.length ? (
          <ul className="rows">
            {regs.results.slice(0, per).map((r) => (
              <li key={r.id}>
                <strong>
                  {r.name} · {r.title}
                </strong>
                <p className="muted">
                  {r.email && r.email + " · "}{statusName[r.status]} · 등록비 {money(r.fee)}
                  {r.registration_category && " · " + r.registration_category}
                  {r.paid_at ? " · 입금 확인" : ""}
                  {r.attended_at ? " · 출석 확인" : ""}
                </p>
                {r.applicant_details && <details>
                  <summary>신청서 정보</summary>
                  <ApplicantDetails details={JSON.parse(r.applicant_details)} />
                  {!r.member_id && <p>비회원 등록 확인 코드 <code>{r.id}</code></p>}
                </details>}
                {r.status === "registered" && (
                  <form action={confirmRegistration} className="actions">
                    <input type="hidden" name="registration" value={r.id} />
                    {r.fee > 0 && !r.paid_at && (
                      <button name="type" value="paid">
                        입금 확인
                      </button>
                    )}
                    {!r.attended_at && r.starts_at <= timestamp() && (
                      <button name="type" value="attended">
                        출석 확인
                      </button>
                    )}
                  </form>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <Empty>신청자가 없습니다.</Empty>
        )}
      </section>
      <Pager
        page={off / per + 1}
        more={regs.results.length > per}
        tab="events"
        query={query}
      />
    </>
  );
}
async function Consultations({ db, off, board }) {
  const list = await db
    .prepare(
      "SELECT q.*,m.name FROM consultations q JOIN members m ON m.id=q.member_id WHERE (?='' OR q.board=?) ORDER BY (status='답변 완료'),created_at DESC LIMIT ? OFFSET ?",
    )
    .bind(board, board, per + 1, off)
    .all();
  return (
    <>
      <section className="box">
        <h2>비공개 문의</h2>
        <nav className="sections" aria-label="문의 분류">
          <Link href={managementUrl("boards")}>게시판 관리</Link>
          {[["", "전체"], ["qa", "Q&A게시판"], ["insurance", "보험상담"]].map(([key, title]) =>
            <Link key={key} aria-current={board === key ? "page" : undefined}
              href={managementUrl("consult", { board: key })}>{title}</Link>
          )}
        </nav>
        {list.results.length ? (
          <ul className="rows">
            {list.results.slice(0, per).map((q) => (
              <li key={q.id}>
                <details>
                  <summary>
                    {q.subject} · {q.status}
                  </summary>
                  <p className="muted">
                    {q.name} · {q.board === "insurance" ? "보험상담" : q.board === "qa" ? "Q&A" : q.category} · {dateKR(q.created_at)}
                  </p>
                  <p className="body">{q.body}</p>
                  <form action={respond} className="stack">
                    <input type="hidden" name="id" value={q.id} /><input type="hidden" name="boardFilter" value={board} />
                    <Field title="상태">
                      <select
                        name="status"
                        defaultValue={
                          q.status === "답변 완료" ? q.status : "확인 중"
                        }
                      >
                        <option>확인 중</option>
                        <option>답변 완료</option>
                      </select>
                    </Field>
                    <Field title="답변">
                      <textarea
                        name="response"
                        rows={4}
                        defaultValue={q.response || ""}
                        maxLength={5000}
                      />
                    </Field>
                    <button>회원에게 반영</button>
                  </form>
                </details>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>접수한 문의가 없습니다.</Empty>
        )}
      </section>
      <Pager
        page={off / per + 1}
        more={list.results.length > per}
        tab="consult"
        query=""
        board={board}
      />
    </>
  );
}
async function Files({ db, off, kind }) {
  const list = await db
    .prepare(
      "SELECT id,name,access,hidden,created_at FROM files WHERE (?='' OR kind=?) ORDER BY created_at DESC LIMIT ? OFFSET ?",
    )
    .bind(kind, kind, per + 1, off)
    .all();
  const events = await db
    .prepare("SELECT id,title FROM events ORDER BY starts_at DESC LIMIT 150")
    .all();
  return (
    <>
      <section className="box">
        <h2>{kind ? "학술동영상 등록" : "자료 등록"}</h2>
        <nav className="sections" aria-label="자료 분류">
          <Link href={managementUrl("boards")}>게시판 관리</Link>
          <Link href={managementUrl("files")} aria-current={!kind ? "page" : undefined}>자료실</Link>
          <Link href={managementUrl("files", { kind: "lecture" })} aria-current={kind ? "page" : undefined}>학술동영상</Link>
        </nav>
        <form action={upload} className="stack">
          <input type="hidden" name="kindFilter" value={kind} />
          <Field title="자료명" name="name" required maxLength={180} />
          <Field title="설명">
            <textarea name="description" maxLength={2000} />
          </Field>
          <div className="pair">
            <Field title="주제" name="topic" maxLength={120} />
            <Field title="연자" name="speaker" maxLength={120} />
            <Field title="분류">
              <select name="kind" defaultValue={kind || "form"}>
                <option value="lecture">교육·강의</option>
                <option value="insurance">보험·청구</option>
                <option value="form">실무 서식</option>
                <option value="other">기타</option>
              </select>
            </Field>
            <Field title="열람 대상">
              <select name="access">
                <option value="member">정회원</option>
                <option value="public">전체 공개</option>
              </select>
            </Field>
          </div>
          <Field title="관련 행사">
            <select name="event">
              <option value="">해당 없음</option>
              {events.results.map((e) => (
                <option value={e.id} key={e.id}>
                  {e.title}
                </option>
              ))}
            </select>
          </Field>
          <Field
            title="파일 (최대 10MB)"
            name="file"
            type="file"
            accept=".pdf,.mp4,.webm,.docx,.xlsx,.pptx,.hwp,.hwpx,.jpg,.jpeg,.png"
          />
          <details>
            <summary>대용량 강의 영상 연결</summary>
            <p className="muted">
              비공개 R2 버킷의 incoming/ 아래에 영문 파일명으로 먼저
              업로드하세요. 파일 선택을 비운 상태에서 객체 키를 입력합니다.
            </p>
            <Field
              title="R2 객체 키"
              name="object"
              placeholder="incoming/workshop.mp4"
              maxLength={259}
            />
          </details>
          <button>자료 게시</button>
        </form>
      </section>
      <section className="box">
        <h2>게시 자료</h2>
        {list.results.length ? (
          <ul className="rows">
            {list.results.slice(0, per).map((f) => (
              <li key={f.id}>
                {f.hidden ? <strong>{f.name}</strong> : <a href={"/api/files/" + f.id}>{f.name}</a>} ·{" "}
                {f.hidden ? "숨김" : f.access === "member" ? "정회원" : "공개"}
                <form action={toggleFile}>
                  <input type="hidden" name="id" value={f.id} />
                  <input type="hidden" name="kindFilter" value={kind} />
                  {Boolean(f.hidden) && <input type="hidden" name="show" value="1" />}
                  <button className="secondary">{f.hidden ? "다시 표시" : "숨기기"}</button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>등록한 자료가 없습니다.</Empty>
        )}
      </section>
      <Pager
        page={off / per + 1}
        more={list.results.length > per}
        tab="files"
        kind={kind}
        query=""
      />
    </>
  );
}
export default async function Management({ query: q, tab }) {
  await requireStaff();
  const query = typeof q.q === "string" ? q.q.slice(0, 120) : "";
  const off = (Math.min(100000, Math.max(1, parseInt(q.p, 10) || 1)) - 1) * per;
  const { DB: db } = await portalEnv();
  const board = ["qa", "insurance"].includes(q.board) ? q.board : "";
  const Component = { members: Members, events: Events, consult: Consultations, files: Files }[tab];
  return (
    <div className="memberManagement">
      {tab !== "boards" && <Note code={q.note} />}
      {tab === "banners" ? <Banners db={db} query={q} />
        : tab === "events" && typeof q.event === "string" ? <EditEvent id={q.event} />
        : tab === "boards" ? <BoardManagement db={db} query={q} />
        : tab === "clinics" ? <ClinicAdmin />
        : <Component db={db} off={off} query={query} board={board} kind={q.kind === "lecture" ? "lecture" : ""} />}
    </div>
  );
}
