import Link from "next/link";
import { dateKR, id } from "../../lib/portal";
import { approvalIdPattern, approvalPath, approvalSettings, approvalStates, approvalVisibility, readableApproval } from "../../lib/internal-approvals";
import { ApprovalDecisionForm, ApprovalLineForm, ApprovalSubmissionForm } from "./approval-forms";
import { Empty, Field } from "./ui";
import "./internal-approvals.css";

const notices = {
  "line-saved": "결재선을 저장했습니다.",
  submitted: "결재 문서를 올렸습니다.",
  decided: "결재 결과를 저장했습니다.",
};
const pageSize = 20;
const validDate = (input) => typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input) ? input : "";

function StateBadge({ status, children }) {
  return <span className="approvalBadge" data-status={status}>{children || approvalStates[status]}</span>;
}

async function ApprovalList({ db, query, member, access }) {
  const status = typeof query.status === "string" && Object.hasOwn(approvalStates, query.status) ? query.status : "";
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const from = validDate(query.from), to = validDate(query.to);
  const invalidPeriod = Boolean(from && to && from > to);
  const page = Math.max(1, Math.min(10000, Number.parseInt(query.p, 10) || 1));
  const filterDate = status === "approved" || status === "rejected" ? "d.decided_at" : "d.submitted_at";
  const { results } = invalidPeriod ? { results: [] } : await db.prepare(`SELECT d.*,
      (SELECT COUNT(*) FROM approval_steps WHERE document_id=d.id AND status='approved') AS approvals,
      (SELECT COUNT(*) FROM approval_steps WHERE document_id=d.id) AS steps,
      (SELECT role_label FROM approval_steps WHERE document_id=d.id AND status='pending' ORDER BY position LIMIT 1) AS next_role
    FROM approval_documents d WHERE ${approvalVisibility}
    AND (?1='' OR d.status=?1) AND instr(lower(d.title),lower(?4))>0
    AND (?5='' OR date(${filterDate},'+9 hours')>=?5) AND (?6='' OR date(${filterDate},'+9 hours')<=?6)
    ORDER BY ${filterDate} DESC,d.id LIMIT ?7 OFFSET ?8`)
    .bind(status, member.id, Number(access.superadmin), q, from, to, pageSize + 1, (page - 1) * pageSize).all();
  const href = (p) => approvalPath + "&" + new URLSearchParams({ status, q, from, to, p });
  return <section className="box stack">
    <h2>결재 문서</h2>
    <form className="approvalSearch" action="/member">
      <input type="hidden" name="view" value="approvals" />
      <Field title="결재 상태"><select name="status" defaultValue={status}>
        <option value="">전체</option>
        {Object.entries(approvalStates).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></Field>
      <Field title="제목 검색" name="q" type="search" defaultValue={q} placeholder="예: 외부 회의" maxLength={100} />
      <Field title="시작일" type="date" name="from" defaultValue={from} />
      <Field title="종료일" type="date" name="to" defaultValue={to} />
      <div className="actions"><button>검색</button>{(q || status || from || to) && <Link href={approvalPath}>초기화</Link>}</div>
    </form>
    <p className="muted">기간은 한국 시간 기준입니다. 완료·반려 목록은 처리일, 전체·대기 목록은 상신일로 검색합니다.</p>
    {invalidPeriod ? <p className="approvalError" role="alert">종료일은 시작일과 같거나 이후여야 합니다.</p>
      : !results.length ? <Empty>검색 조건에 맞는 결재 문서가 없습니다.</Empty>
      : <ul className="rows approvalDocuments">
        {results.slice(0, pageSize).map((doc) => <li key={doc.id}>
          <div>
            <Link className="approvalDocumentTitle" href={approvalPath + "&document=" + doc.id}>{doc.title}</Link>
            <p className="muted">{doc.author_label} {doc.author_name} · {doc.decided_at ? "처리 " + dateKR(doc.decided_at) : "상신 " + dateKR(doc.submitted_at)}</p>
          </div>
          <div className="approvalDocumentMeta"><StateBadge status={doc.status} />
            <span>{doc.approvals}/{doc.steps} 승인{doc.status === "pending" && doc.next_role ? " · " + doc.next_role + " 대기" : ""}</span>
          </div>
        </li>)}
      </ul>}
    {(page > 1 || results.length > pageSize) && <nav className="actions" aria-label="결재 문서 페이지">
      {page > 1 && <Link href={href(page - 1)}>이전</Link>}<span>{page}페이지</span>
      {results.length > pageSize && <Link href={href(page + 1)}>다음</Link>}
    </nav>}
  </section>;
}

async function ApprovalDetail({ db, member, access, documentId }) {
  const doc = approvalIdPattern.test(documentId) ? await readableApproval(db, documentId, member.id, access.superadmin) : null;
  if (!doc) return <section className="box"><Empty>결재 문서를 찾을 수 없습니다.</Empty><Link href={approvalPath}>목록으로</Link></section>;
  const [{ results: steps }, { results: files }] = await Promise.all([
    db.prepare("SELECT * FROM approval_steps WHERE document_id=? ORDER BY position").bind(doc.id).all(),
    db.prepare("SELECT id,name,size FROM approval_attachments WHERE document_id=? ORDER BY name,id").bind(doc.id).all(),
  ]);
  const active = doc.status === "pending" ? steps.find((step) => step.status === "pending") : null;
  return <>
    <section className="box stack">
      <div className="approvalDetailHeading"><h2>{doc.title}</h2><StateBadge status={doc.status} /></div>
      <p className="muted">{doc.author_label} {doc.author_name} · 상신 {dateKR(doc.submitted_at)}
        {doc.decided_at && " · 처리 " + dateKR(doc.decided_at)}</p>
      <div className="approvalBody">{doc.body}</div>
      {files.length > 0 && <div>
        <h3>첨부 파일</h3>
        <ul className="rows approvalAttachments">{files.map((file) => <li key={file.id}>
          <a href={"/api/internal-approvals/attachments/" + file.id}>{file.name}</a>
          <span className="muted">{(file.size / 1024).toLocaleString("ko-KR", { maximumFractionDigits: 1 })} KB</span>
        </li>)}</ul>
      </div>}
    </section>
    <section className="box stack">
      <h2>결재 진행 상황</h2>
      <ol className="approvalSteps">{steps.map((step) => <li key={step.position}>
        <div><strong>{step.position}. {step.role_label} · {step.member_name}</strong>
          {step.decided_at && <span className="muted"> · {dateKR(step.decided_at)}</span>}</div>
        <StateBadge status={step.status}>
          {step.status === "approved" ? "승인" : step.status === "rejected" ? "반려"
            : step.position === active?.position ? "결재 차례" : doc.status === "rejected" ? "미진행" : "미결재"}
        </StateBadge>
        {step.note && <p className="approvalStepNote">{step.note}</p>}
      </li>)}</ol>
      {active?.member_id === member.id && <ApprovalDecisionForm documentId={doc.id} />}
    </section>
    <Link className="action secondary" href={approvalPath}>목록으로</Link>
  </>;
}

async function ApprovalSettingsPanel({ db }) {
  const settings = await approvalSettings(db);
  let initial = null;
  if (settings) {
    const ids = [settings.submitter_id, ...settings.approvers.map(({ memberId }) => memberId)];
    const { results } = await db.prepare(`SELECT id,username FROM members WHERE id IN (${ids.map(() => "?").join(",")}) AND withdrawn_at IS NULL`)
      .bind(...ids).all();
    const username = new Map(results.map((member) => [member.id, member.username]));
    initial = {
      revision: settings.revision, submitter_label: settings.submitter_label, submitterUsername: username.get(settings.submitter_id),
      approvers: settings.approvers.map(({ memberId, label }) => ({ label, username: username.get(memberId) })),
    };
  }
  return <section className="box stack">
    <h2>결재선 설정</h2>
    <p className="muted">직책과 실제 회원 아이디를 지정하세요. 변경한 결재선은 이후 상신하는 문서부터 적용됩니다.</p>
    <ApprovalLineForm key={initial?.revision || "new"} settings={initial} />
  </section>;
}

export default function InternalApprovals({ db, member, access, query }) {
  const tab = query.approvalTab === "line" && access.superadmin ? "line" : query.approvalTab === "new" && access.submit ? "new" : "list";
  const documentId = typeof query.document === "string" ? query.document : "";
  const note = Object.hasOwn(notices, query.approvalNote) ? notices[query.approvalNote] : null;
  return <div className="stack approvalWorkspace">
    <nav className="sections approvalTabs" aria-label="내부 결재 메뉴">
      <Link href={approvalPath} aria-current={tab === "list" ? "page" : undefined}>결재 문서</Link>
      {access.submit && <Link href={approvalPath + "&approvalTab=new"} aria-current={tab === "new" ? "page" : undefined}>결재 올리기</Link>}
      {access.superadmin && <Link href={approvalPath + "&approvalTab=line"} aria-current={tab === "line" ? "page" : undefined}>결재선 설정</Link>}
    </nav>
    {note && <p className="notice" role="status">{note}</p>}
    {tab === "line" ? <ApprovalSettingsPanel db={db} />
      : tab === "new" ? <section className="box stack"><h2>결재 올리기</h2><ApprovalSubmissionForm documentId={id()} /></section>
      : documentId ? <ApprovalDetail db={db} member={member} access={access} documentId={documentId} />
      : <ApprovalList db={db} member={member} access={access} query={query} />}
  </div>;
}
