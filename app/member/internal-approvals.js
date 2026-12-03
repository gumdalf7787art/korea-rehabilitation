import Link from "next/link";
import { FilePlus2, Settings2 } from "lucide-react";
import { dateKR, id } from "../../lib/portal";
import { approvalIdPattern, approvalPath, approvalSearchPath, approvalSettings, approvalSettingsPath, approvalStates, approvalTeamMembers, canManageApproval } from "../../lib/internal-approvals";
import { ApprovalCompletionNotice, ApprovalDecisionForm, ApprovalDeleteForm, ApprovalEditForm, ApprovalSubmissionForm, ApprovalTeamForm } from "./approval-forms";
import { Empty, Field } from "./ui";
import "./internal-approvals.css";

const notices = {
  "team-saved": "총무팀 권한을 저장했습니다.",
  decided: "결재 결과를 저장했습니다.",
  edited: "문서를 수정했습니다.",
  deleted: "문서를 삭제했습니다.",
};
const pageSize = 20;
const newPath = approvalPath + "&approvalTab=new";
const validDate = (input) => typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input) ? input : "";

function StateBadge({ status, children }) {
  return <span className="approvalBadge" data-status={status}>{children || approvalStates[status]}</span>;
}

async function ApprovalList({ db, query, member, access, searching }) {
  const status = searching && typeof query.status === "string" && Object.hasOwn(approvalStates, query.status) ? query.status : "";
  const q = searching && typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const from = searching ? validDate(query.from) : "", to = searching ? validDate(query.to) : "";
  const invalidPeriod = Boolean(from && to && from > to);
  const filterDate = status === "approved" || status === "rejected" ? "decided_at" : "submitted_at";
  const displayStatus = `CASE WHEN d.status='pending' AND NOT EXISTS (
    SELECT 1 FROM approval_steps WHERE document_id=d.id) THEN 'shared' ELSE d.status END`;
  const filters = `d.deleted_at IS NULL AND (?1='' OR (${displayStatus})=?1) AND instr(lower(d.title),lower(?2))>0
    AND (?3='' OR date(d.${filterDate},'+9 hours')>=?3) AND (?4='' OR date(d.${filterDate},'+9 hours')<=?4)`;
  const parameters = [status, q, from, to];
  const total = invalidPeriod ? 0 : (await db.prepare(`SELECT COUNT(*) AS total FROM approval_documents d WHERE ${filters}`)
    .bind(...parameters).first()).total;
  const pageCount = Math.ceil(total / pageSize);
  const page = Math.max(1, Math.min(pageCount, Number.parseInt(query.p, 10) || 1));
  const groupStart = Math.floor((page - 1) / 10) * 10 + 1;
  const groupEnd = Math.min(groupStart + 9, pageCount);
  const { results } = !total ? { results: [] } : await db.prepare(`
    SELECT d.id,d.title,substr(d.body,1,160) AS preview,d.author_label,d.author_name,d.status,d.submitted_at,d.decided_at,
      (${displayStatus}) AS display_status,
      (SELECT COUNT(*) FROM approval_steps WHERE document_id=d.id AND status='approved') AS approvals,
      (SELECT COUNT(*) FROM approval_steps WHERE document_id=d.id) AS steps,
      EXISTS(SELECT 1 FROM approval_steps WHERE document_id=d.id AND member_id=?5 AND status='pending') AS awaiting_me
    FROM approval_documents d WHERE ${filters}
    ORDER BY d.${filterDate} DESC,d.id DESC LIMIT ?6 OFFSET ?7`)
    .bind(...parameters, member.id, pageSize, (page - 1) * pageSize).all();
  const source = searching ? approvalSearchPath : approvalPath;
  const href = (p) => source + "&" + new URLSearchParams(searching ? { status, q, from, to, p } : { p });
  return <section className="box stack">
    <div className="approvalDetailHeading approvalListHeading">
      <h2>{searching ? "문서 검색" : "최근 문서"}</h2>
      {!searching && access.submit && <Link className="action approvalNew approvalCompose" href={newPath}><FilePlus2 size={17} /> 새 문서 작성</Link>}
    </div>
    {searching && <><form className="approvalSearch" action="/member">
      <input type="hidden" name="view" value="approvals" />
      <input type="hidden" name="approvalTab" value="search" />
      <Field title="결재 상태"><select name="status" defaultValue={status}>
        <option value="">전체</option>
        {Object.entries(approvalStates).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></Field>
      <Field title="제목 검색" name="q" type="search" defaultValue={q} placeholder="예: 외부 회의" maxLength={100} />
      <Field title="시작일" type="date" name="from" defaultValue={from} />
      <Field title="종료일" type="date" name="to" defaultValue={to} />
      <div className="actions"><button>검색</button>{(q || status || from || to) && <Link href={approvalSearchPath}>초기화</Link>}</div>
    </form>
    <p className="muted">기간은 한국 시간 기준입니다. 완료·반려 목록은 처리일, 전체·진행 중 목록은 상신일로 검색합니다.</p>
    {!invalidPeriod && <p className="approvalResultCount">검색 결과 <strong>{total.toLocaleString("ko-KR")}건</strong></p>}</>}
    {invalidPeriod ? <p className="approvalError" role="alert">종료일은 시작일과 같거나 이후여야 합니다.</p>
      : !results.length ? <Empty>{searching ? "검색 조건에 맞는 문서가 없습니다." : "등록된 문서가 없습니다."}</Empty>
      : <div className="approvalTableScroll"><table className="approvalDocuments">
        <thead><tr><th scope="col">제목</th><th scope="col">상신자</th><th scope="col">결재 상태</th><th scope="col">상신일</th></tr></thead>
        <tbody>{results.map((doc) => <tr key={doc.id}>
          <td><Link className="approvalDocumentTitle" href={href(page) + "&document=" + doc.id}>{doc.title}</Link>
            <p className="muted approvalPreview">{doc.preview}</p></td>
          <td>{doc.author_name}<span className="muted approvalTableSub">{doc.author_label}</span></td>
          <td><StateBadge status={doc.display_status} />
            {!!doc.steps && <span className="muted approvalTableSub">{doc.approvals}/{doc.steps} 승인
              {access.review && doc.status === "pending" && doc.awaiting_me ? " · 내 결재 대기" : ""}</span>}</td>
          <td>{dateKR(doc.submitted_at)}{doc.decided_at && <span className="muted approvalTableSub">처리 {dateKR(doc.decided_at)}</span>}</td>
        </tr>)}</tbody>
      </table></div>}
    {pageCount > 0 && <nav className="approvalPagination" aria-label="결재 문서 페이지">
      {groupStart > 1 && <Link href={href(groupStart - 1)} aria-label="이전 10페이지">이전</Link>}
      {Array.from({ length: groupEnd - groupStart + 1 }, (_, i) => groupStart + i).map((number) =>
        <Link key={number} href={href(number)} aria-label={`${number}페이지`} aria-current={number === page ? "page" : undefined}>{number}</Link>)}
      {groupEnd < pageCount && <Link href={href(groupEnd + 1)} aria-label="다음 10페이지">다음</Link>}
    </nav>}
  </section>;
}

async function ApprovalDetail({ db, member, access, documentId, backHref, submitted, editing }) {
  const doc = approvalIdPattern.test(documentId) ? await db.prepare("SELECT * FROM approval_documents WHERE id=? AND deleted_at IS NULL").bind(documentId).first() : null;
  if (!doc) return <section className="box"><Empty>결재 문서를 찾을 수 없습니다.</Empty><Link href={backHref}>목록으로</Link></section>;
  const manageable = canManageApproval(access, member, doc);
  const detailHref = backHref + "&document=" + doc.id;
  if (editing && manageable) return <section className="box stack">
    <h2>문서 수정</h2>
    <ApprovalEditForm document={{ id: doc.id, title: doc.title, body: doc.body }} backHref={backHref} cancelHref={detailHref} />
  </section>;
  const [{ results: steps }, { results: files }] = await Promise.all([
    db.prepare("SELECT * FROM approval_steps WHERE document_id=? ORDER BY position").bind(doc.id).all(),
    db.prepare("SELECT id,name,size FROM approval_attachments WHERE document_id=? ORDER BY name,id").bind(doc.id).all(),
  ]);
  const shared = doc.status === "pending" && !steps.length;
  const mayDecide = access.review && doc.author_id !== member.id && doc.status === "pending"
    && steps.some((step) => step.member_id === member.id && step.status === "pending");
  return <>
    <section className="box stack">
      {submitted && doc.author_id === member.id && <ApprovalCompletionNotice shared={shared} />}
      <div className="approvalDetailHeading"><h2>{doc.title}</h2><StateBadge status={shared ? "shared" : doc.status} /></div>
      <p className="muted">{doc.author_label} {doc.author_name} · 상신 {dateKR(doc.submitted_at)}
        {doc.decided_at && " · 처리 " + dateKR(doc.decided_at)}</p>
    </section>
    {!!steps.length && <section className="box stack">
      <h2>결재 라인 및 진행 상황</h2>
      <ul className="approvalSteps">{steps.map((step) => <li key={step.position}>
        <div><strong>{step.role_label} · {step.member_name}</strong>
          {step.decided_at && <span className="muted"> · {dateKR(step.decided_at)}</span>}</div>
        <StateBadge status={step.status}>
          {step.status === "approved" ? "승인" : step.status === "rejected" ? "반려"
            : doc.status === "rejected" ? "미진행" : "미결재"}
        </StateBadge>
        {step.note && <p className="approvalStepNote">{step.note}</p>}
      </li>)}</ul>
      {mayDecide && <ApprovalDecisionForm documentId={doc.id} />}
    </section>}
    <section className="box stack">
      <h2>문서 내용</h2>
      <div className="approvalBody">{doc.body}</div>
      {files.length > 0 && <div>
        <h3>첨부 파일</h3>
        <ul className="rows approvalAttachments">{files.map((file) => <li key={file.id}>
          <a href={"/api/internal-approvals/attachments/" + file.id}>{file.name}</a>
          <span className="muted">{(file.size / 1024).toLocaleString("ko-KR", { maximumFractionDigits: 1 })} KB</span>
        </li>)}</ul>
      </div>}
    </section>
    <div className="actions approvalDocumentActions">
      <Link className="action secondary" href={backHref}>목록으로</Link>
      {manageable && <><Link className="action secondary" href={detailHref + "&edit=1"}>수정</Link>
        <ApprovalDeleteForm documentId={doc.id} backHref={backHref} /></>}
    </div>
  </>;
}

async function ApprovalSettingsPanel({ db }) {
  const settings = await approvalSettings(db);
  const members = await approvalTeamMembers(db, settings.members);
  const submitter = members.find((member) => member.id === settings.submitterId);
  return <section className="box stack">
    <h2>총무팀 권한 설정</h2>
    <p className="muted">총무팀에 추가한 회원은 모든 내부 결재 문서를 볼 수 있습니다. 상신 담당자를 선택하고, 결재할 사람만 결재권자로 체크하세요.</p>
    <ApprovalTeamForm key={settings.revision} revision={settings.revision} initialMembers={members} initialSubmitter={submitter?.id} />
  </section>;
}

export default function InternalApprovals({ db, member, access, query }) {
  if (!access.visible) return null;
  const searching = query.approvalTab === "search" || (!query.approvalTab && ["status", "q", "from", "to"].some((key) => Object.hasOwn(query, key)));
  const tab = query.approvalTab === "line" && access.superadmin ? "line"
    : query.approvalTab === "new" && access.submit ? "new" : searching ? "search" : "list";
  const documentId = typeof query.document === "string" ? query.document : "";
  const note = Object.hasOwn(notices, query.approvalNote) ? notices[query.approvalNote] : null;
  const backParams = new URLSearchParams();
  for (const key of searching ? ["status", "q", "from", "to", "p"] : ["p"]) {
    if (typeof query[key] === "string") backParams.set(key, query[key]);
  }
  const backHref = (searching ? approvalSearchPath : approvalPath) + (backParams.size ? "&" + backParams : "");
  return <div className="stack approvalWorkspace">
    <div className="approvalToolbar">
      <nav className="sections approvalTabs" aria-label="내부 결재 메뉴">
        <Link href={approvalPath} aria-current={tab === "list" || tab === "new" ? "page" : undefined}>문서 결재</Link>
        <Link href={approvalSearchPath} aria-current={tab === "search" ? "page" : undefined}>문서 검색</Link>
      </nav>
      {access.superadmin && <Link className="action secondary approvalNew" href={approvalSettingsPath} aria-current={tab === "line" ? "page" : undefined}><Settings2 size={16} /> 총무팀 권한 설정</Link>}
    </div>
    {note && <p className="notice" role="status">{note}</p>}
    {tab === "line" ? <ApprovalSettingsPanel db={db} />
      : tab === "new" ? <section className="box stack"><h2>새 문서 작성</h2>
        <ApprovalSubmissionForm documentId={id()} />
      </section>
      : documentId ? <ApprovalDetail db={db} member={member} access={access} documentId={documentId} backHref={backHref}
        submitted={query.approvalNote === "submitted"} editing={query.edit === "1"} />
      : <ApprovalList db={db} member={member} access={access} query={query} searching={searching} />}
  </div>;
}
