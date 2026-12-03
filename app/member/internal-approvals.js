import Link from "next/link";
import { FilePlus2, Settings2 } from "lucide-react";
import { dateKR, id } from "../../lib/portal";
import { approvalIdPattern, approvalPath, approvalSearchPath, approvalSettings, approvalSettingsPath, approvalStates, approvalVisibility, readableApproval } from "../../lib/internal-approvals";
import { ApprovalCompletionNotice, ApprovalDecisionForm, ApprovalLineForm, ApprovalSubmissionForm, ApprovalSubmitterForm } from "./approval-forms";
import { Empty, Field } from "./ui";
import "./internal-approvals.css";

const notices = {
  "line-saved": "결재 라인을 저장했습니다.",
  "submitter-saved": "상신 담당자를 저장했습니다.",
  decided: "결재 결과를 저장했습니다.",
};
const pageSize = 20;
const newPath = approvalPath + "&approvalTab=new";
const validDate = (input) => typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input) ? input : "";

function StateBadge({ status, children }) {
  return <span className="approvalBadge" data-status={status}>{children || approvalStates[status]}</span>;
}

async function ApprovalList({ db, query, member, access, searching }) {
  const status = searching ? (typeof query.status === "string" && Object.hasOwn(approvalStates, query.status) ? query.status : "") : "pending";
  const q = searching && typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const from = searching ? validDate(query.from) : "", to = searching ? validDate(query.to) : "";
  const invalidPeriod = Boolean(from && to && from > to);
  const page = Math.max(1, Math.min(10000, Number.parseInt(query.p, 10) || 1));
  const filterDate = status === "approved" || status === "rejected" ? "d.decided_at" : "d.submitted_at";
  const { results } = invalidPeriod ? { results: [] } : await db.prepare(`SELECT d.id,d.title,substr(d.body,1,160) AS preview,d.author_label,d.author_name,d.status,d.submitted_at,d.decided_at,
      (SELECT COUNT(*) FROM approval_steps WHERE document_id=d.id AND status='approved') AS approvals,
      (SELECT COUNT(*) FROM approval_steps WHERE document_id=d.id) AS steps,
      EXISTS(SELECT 1 FROM approval_steps WHERE document_id=d.id AND member_id=?2 AND status='pending') AS awaiting_me
    FROM approval_documents d WHERE ${approvalVisibility}
    AND (?1='' OR d.status=?1) AND instr(lower(d.title),lower(?4))>0
    AND (?5='' OR date(${filterDate},'+9 hours')>=?5) AND (?6='' OR date(${filterDate},'+9 hours')<=?6)
    ORDER BY ${filterDate} DESC,d.id LIMIT ?7 OFFSET ?8`)
    .bind(status, member.id, Number(access.superadmin), q, from, to, pageSize + 1, (page - 1) * pageSize).all();
  const source = searching ? approvalSearchPath : approvalPath;
  const href = (p) => source + "&" + new URLSearchParams(searching ? { status, q, from, to, p } : { p });
  return <section className="box stack">
    <div className="approvalDetailHeading">
      <h2>{searching ? "문서 검색" : "결재 중인 문서"}</h2>
      {!searching && (access.submit || access.superadmin) && <Link className="action approvalNew" href={newPath}><FilePlus2 size={17} /> 새 문서 작성</Link>}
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
    <p className="muted">기간은 한국 시간 기준입니다. 완료·반려 목록은 처리일, 전체·진행 중 목록은 상신일로 검색합니다.</p></>}
    {invalidPeriod ? <p className="approvalError" role="alert">종료일은 시작일과 같거나 이후여야 합니다.</p>
      : !results.length ? <Empty>{searching ? "검색 조건에 맞는 결재 문서가 없습니다." : "결재 중인 문서가 없습니다."}</Empty>
      : <div className="approvalTableScroll"><table className="approvalDocuments">
        <thead><tr><th scope="col">제목</th><th scope="col">상신자</th><th scope="col">결재 상태</th><th scope="col">상신일</th></tr></thead>
        <tbody>{results.slice(0, pageSize).map((doc) => <tr key={doc.id}>
          <td><Link className="approvalDocumentTitle" href={href(page) + "&document=" + doc.id}>{doc.title}</Link>
            <p className="muted approvalPreview">{doc.preview}</p></td>
          <td>{doc.author_name}<span className="muted approvalTableSub">{doc.author_label}</span></td>
          <td><StateBadge status={doc.status} />
            <span className="muted approvalTableSub">{doc.approvals}/{doc.steps} 승인{doc.status === "pending" && doc.awaiting_me ? " · 내 결재 대기" : ""}</span></td>
          <td>{dateKR(doc.submitted_at)}{doc.decided_at && <span className="muted approvalTableSub">처리 {dateKR(doc.decided_at)}</span>}</td>
        </tr>)}</tbody>
      </table></div>}
    {(page > 1 || results.length > pageSize) && <nav className="actions" aria-label="결재 문서 페이지">
      {page > 1 && <Link href={href(page - 1)}>이전</Link>}<span>{page}페이지</span>
      {results.length > pageSize && <Link href={href(page + 1)}>다음</Link>}
    </nav>}
  </section>;
}

async function ApprovalDetail({ db, member, access, documentId, backHref, submitted }) {
  const doc = approvalIdPattern.test(documentId) ? await readableApproval(db, documentId, member.id, access.superadmin) : null;
  if (!doc) return <section className="box"><Empty>결재 문서를 찾을 수 없습니다.</Empty><Link href={backHref}>목록으로</Link></section>;
  const [{ results: steps }, { results: files }] = await Promise.all([
    db.prepare("SELECT * FROM approval_steps WHERE document_id=? ORDER BY position").bind(doc.id).all(),
    db.prepare("SELECT id,name,size FROM approval_attachments WHERE document_id=? ORDER BY name,id").bind(doc.id).all(),
  ]);
  const mayDecide = doc.status === "pending" && steps.some((step) => step.member_id === member.id && step.status === "pending");
  return <>
    <section className="box stack">
      {submitted && doc.author_id === member.id && <ApprovalCompletionNotice />}
      <div className="approvalDetailHeading"><h2>{doc.title}</h2><StateBadge status={doc.status} /></div>
      <p className="muted">{doc.author_label} {doc.author_name} · 상신 {dateKR(doc.submitted_at)}
        {doc.decided_at && " · 처리 " + dateKR(doc.decided_at)}</p>
    </section>
    <section className="box stack">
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
    </section>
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
    <Link className="action secondary" href={backHref}>목록으로</Link>
  </>;
}

async function ApprovalSettingsPanel({ db }) {
  const settings = await approvalSettings(db);
  const ids = [settings.submitter_id, ...settings.approvers.map(({ memberId }) => memberId)].filter(Boolean);
  const { results } = ids.length ? await db.prepare(`SELECT id,name,nickname,username FROM members
    WHERE id IN (${ids.map(() => "?").join(",")}) AND withdrawn_at IS NULL`).bind(...ids).all() : { results: [] };
  const memberById = new Map(results.map((member) => [member.id, member]));
  const submitter = memberById.get(settings.submitter_id);
  const approvers = settings.approvers.map((role) => ({ ...role, member: memberById.get(role.memberId) }));
  const name = (member) => member.nickname && member.nickname !== member.name ? `${member.name} (${member.nickname})` : member.name;
  return <>
    <section className="box stack">
      <h2>결재 권한 현황</h2>
      <div className="approvalRoleSummary">
        <div className="stack">
          <h3>상신 담당자</h3>
          {submitter ? <p><strong>{name(submitter)}</strong> · {settings.submitter_label} <span className="muted">({submitter.username})</span></p>
            : <p className="muted">{settings.submitter_id ? "다시 지정 필요" : "지정된 담당자 없음"}</p>}
          {submitter && <p className="muted">{approvers.length ? "새 문서 작성 및 상신 권한" : "새 문서 작성 가능 · 결재 라인 설정 대기"}</p>}
        </div>
        <div className="stack">
          <h3>결재 라인</h3>
          {approvers.length ? <ul>{approvers.map(({ memberId, label, member }) => <li key={memberId}>
            <strong>{label}</strong> · {member ? <>{name(member)} <span className="muted">({member.username})</span></> : "다시 지정 필요"}
          </li>)}</ul> : <p className="muted">지정된 결재자 없음</p>}
        </div>
      </div>
    </section>
    <section className="box stack" id="approval-submitter">
      <h2>상신 담당자 설정</h2>
      <p className="muted">새 문서를 작성하고 올릴 회원을 지정하세요.</p>
      <ApprovalSubmitterForm key={settings.submitter_revision || "new"} revision={settings.submitter_revision}
        label={settings.submitter_label} member={submitter} />
    </section>
    <section className="box stack" id="approval-line">
      <h2>결재 라인 설정</h2>
      <p className="muted">새 문서에서 승인·반려할 회원을 지정하세요. 결재는 각자 처리할 수 있습니다.</p>
      <ApprovalLineForm key={settings.line_revision || "new"} revision={settings.line_revision} approvers={approvers} />
    </section>
  </>;
}

async function NewApprovalForm({ db, access }) {
  if (!access.submit) return <>
    <p className="muted">지정된 상신 담당자가 새 문서를 작성할 수 있습니다.</p>
    <div className="actions"><Link className="action secondary" href={approvalSettingsPath + "#approval-submitter"}>상신 담당자 확인</Link></div>
  </>;
  const settings = await approvalSettings(db);
  return <ApprovalSubmissionForm documentId={id()} hasReviewers={settings.approvers.length > 0}
    settingsHref={access.superadmin ? approvalSettingsPath + "#approval-line" : undefined} />;
}

export default function InternalApprovals({ db, member, access, query }) {
  const searching = query.approvalTab === "search" || (!query.approvalTab && ["status", "q", "from", "to"].some((key) => Object.hasOwn(query, key)));
  const tab = query.approvalTab === "line" && access.superadmin ? "line"
    : query.approvalTab === "new" && (access.submit || access.superadmin) ? "new" : searching ? "search" : "list";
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
      {access.superadmin && <Link className="action secondary approvalNew" href={approvalSettingsPath} aria-current={tab === "line" ? "page" : undefined}><Settings2 size={16} /> 결재 권한 설정</Link>}
    </div>
    {note && <p className="notice" role="status">{note}</p>}
    {tab === "line" ? <ApprovalSettingsPanel db={db} />
      : tab === "new" ? <section className="box stack"><h2>새 문서 작성</h2>
        <NewApprovalForm db={db} access={access} />
      </section>
      : documentId ? <ApprovalDetail db={db} member={member} access={access} documentId={documentId} backHref={backHref}
        submitted={query.approvalNote === "submitted"} />
      : <ApprovalList db={db} member={member} access={access} query={query} searching={searching} />}
  </div>;
}
