import Link from "next/link";
import { managementUrl } from "./management-url";
import Banners from "./banners";
import BoardManagement, { managedImportedBoard } from "./boards";
import BoardNavigation from "./board-navigation";
import BoardPostManager, { isBoardComposing } from "./board-post-manager";
import { legalConsultationPage } from "../../lib/site";
import ClinicAdmin from "./editor/panel";
import EditEvent from "./events/[id]/panel";

export const primaryManagement = {
  banners: "팝업·알림 배너",
  events: "학술대회 관리",
  boards: "게시판 관리",
};
import {
  dateKR,
  portalEnv,
  requireStaff,
} from "../../lib/portal";
import { Empty, Field, Note } from "../member/ui";
import { respond, toggleFile, upload } from "./actions";
import MemberManagement from "./member-management";
import ConferenceManagement from "./conference-management";
import LectureManagement from "./lecture-management";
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
          {[["", "전체"], ["qa", "Q&A게시판"], ["insurance", legalConsultationPage.title]].map(([key, title]) =>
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
                    {q.name} · {q.board === "insurance" ? legalConsultationPage.title : q.board === "qa" ? "Q&A" : q.category} · {dateKR(q.created_at)}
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
async function Files({ db, off, kind, params }) {
  const board = kind ? "lecture" : "files";
  if (isBoardComposing(params)) return <BoardPostManager db={db} board={board} query={params} />;
  if (kind) return <>
    <LectureManagement db={db} query={params} />
    {!params.video && params.addVideo !== "1" && <BoardPostManager db={db} board="lecture" query={params} />}
  </>;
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
      <BoardPostManager db={db} board={board} query={params} />
      <details className="box boardAdminUpload">
        <summary>{kind ? "학술동영상 파일 등록" : "자료 파일 등록"}</summary>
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
      </details>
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
  const kind = q.kind === "lecture" ? "lecture" : "";
  const activeBoard = tab === "boards" ? managedImportedBoard(q.board) : tab === "files" ? kind || "files"
    : tab === "consult" ? (board === "insurance" ? "consult" : board) : null;
  return (
    <div className="memberManagement">
      {["boards", "files", "consult"].includes(tab) && <BoardNavigation active={activeBoard} />}
      {tab !== "boards" && <Note code={q.note} />}
      {tab === "banners" ? <Banners db={db} query={q} />
        : tab === "events" && typeof q.event === "string" ? <EditEvent id={q.event} />
        : tab === "events" ? <ConferenceManagement db={db} query={q} off={off} search={query} />
        : tab === "members" ? <MemberManagement db={db} params={q} off={off} />
        : tab === "boards" ? <BoardManagement db={db} query={q} />
        : tab === "clinics" ? <ClinicAdmin />
        : tab === "files" ? <Files db={db} off={off} kind={kind} params={q} />
        : <>
          {activeBoard && <BoardPostManager db={db} board={activeBoard} query={q} />}
          {(!activeBoard || !isBoardComposing(q)) && <Consultations db={db} off={off} board={board} />}
        </>}
    </div>
  );
}
