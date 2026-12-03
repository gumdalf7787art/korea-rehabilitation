"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Field } from "./ui";
import { decideApproval, editApproval, saveApprovalTeam, submitApproval } from "./approval-actions";

const keepDraft = (event) => event.preventDefault();

function ErrorText({ state }) {
  return state?.error ? <p className="approvalError" role="alert">{state.error}</p> : null;
}

const memberLabel = (member) => [...new Set([member.name, member.nickname, member.username].filter(Boolean))].join(" · ");

function MemberPicker({ onAdd, members }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);
  const search = useRef(null);
  const term = query.trim();

  useEffect(() => {
    if (!term) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch("/api/internal-approvals/members?" + new URLSearchParams({ q: term }), { signal: controller.signal });
        if (!response.ok) throw new Error("Member search failed");
        const data = await response.json();
        if (!controller.signal.aborted) setResults({ ...data, term });
      } catch {
        if (!controller.signal.aborted) setResults({ term, error: true });
      }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [term]);

  const current = results?.term === term ? results : null;
  return <div className="approvalMemberPicker">
    <Field title="총무팀 회원 검색">
      <input ref={search} type="search" value={query}
        maxLength={50} autoComplete="off" placeholder="이름 또는 닉네임 검색"
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => { if (event.key === "Enter" && !event.nativeEvent.isComposing) event.preventDefault(); }} />
    </Field>
    {term && <>
      {current?.members?.length > 0 && <ul className="approvalMemberResults" aria-label="총무팀 회원 검색 결과">
        {current.members.map((member) => <li key={member.id}>
          <button type="button" className="secondary" disabled={members.some((item) => item.id === member.id)} onClick={() => {
            onAdd({ ...member, reviewer: 0 }); setQuery(""); setResults(null); search.current?.focus();
          }}>{memberLabel(member)}</button>
        </li>)}
      </ul>}
      <span className="muted" role="status">{!current ? "검색 중…" : current.error ? "회원 검색에 실패했습니다. 다시 입력해 주세요."
        : current.more ? "검색어를 더 입력하면 결과를 좁힐 수 있습니다."
          : current.members.length === 0 ? "일치하는 회원이 없습니다." : `${current.members.length}명 검색됨`}</span>
    </>}
  </div>;
}

export function ApprovalTeamForm({ revision, initialMembers, initialSubmitter }) {
  const [state, action, pending] = useActionState(saveApprovalTeam, null);
  const [members, setMembers] = useState(initialMembers);
  const [submitter, setSubmitter] = useState(initialSubmitter || "");
  return <form action={action} onReset={keepDraft} className="stack" aria-busy={pending}>
    <input type="hidden" name="revision" value={revision} />
    <MemberPicker members={members} onAdd={(member) => setMembers((current) => [...current, member])} />
    <Field title="상신 담당자">
      <select name="submitterId" value={submitter} onChange={(event) => setSubmitter(event.target.value)}>
        <option value="">지정 안 함</option>
        {members.map((member) => <option key={member.id} value={member.id}>{memberLabel(member)}</option>)}
      </select>
    </Field>
    {members.length > 0 && <ul className="approvalTeam">
      {members.map((member) => <li key={member.id}>
        <input type="hidden" name="teamMember" value={member.id} />
        <div><strong>{memberLabel(member)}</strong><div className="muted">{submitter === member.id ? "열람 · 상신" : "열람"}</div></div>
        <label><input type="checkbox" name="reviewer" value={member.id} checked={Boolean(member.reviewer)}
          onChange={(event) => {
            const reviewer = Number(event.target.checked);
            setMembers((current) => current.map((entry) => entry.id === member.id ? { ...entry, reviewer } : entry));
          }} /> 결재권자</label>
        <button type="button" className="secondary" aria-label={`${member.name} 팀에서 제외`} disabled={pending} onClick={() => {
          setMembers((current) => current.filter((entry) => entry.id !== member.id));
          if (submitter === member.id) setSubmitter("");
        }}>제외</button>
      </li>)}
    </ul>}
    <ErrorText state={state} />
    <div className="actions"><button disabled={pending}>{pending ? "저장 중…" : "권한 저장"}</button></div>
  </form>;
}

export function ApprovalCompletionNotice({ shared }) {
  const notice = useRef(null);
  useEffect(() => { notice.current?.focus(); }, []);
  return <div ref={notice} tabIndex={-1} className="notice approvalCompletion" role="status">
    <strong>{shared ? "문서를 총무팀에 공유했습니다." : "문서 상신이 완료되었습니다."}</strong>
    {!shared && <p>결재권자와 진행 상태를 확인할 수 있습니다.</p>}
  </div>;
}

export function ApprovalSubmissionForm({ documentId }) {
  const [state, action, pending] = useActionState(submitApproval, null);
  const [kind, setKind] = useState("");
  const [attachmentError, setAttachmentError] = useState("");
  const feedback = useRef(null);
  useEffect(() => { if (state?.error) feedback.current?.focus(); }, [state]);
  return <form action={action} onReset={keepDraft} className="stack" aria-busy={pending}>
    <input type="hidden" name="documentId" value={documentId} />
    <fieldset className="approvalKinds">
      <legend>문서 유형</legend>
      <div>
        <label><input type="radio" name="documentKind" value="review" checked={kind === "review"} onChange={() => setKind("review")} required />
          <span><strong>결재 문서</strong><small>결재권자에게 결재를 요청합니다.</small></span></label>
        <label><input type="radio" name="documentKind" value="shared" checked={kind === "shared"} onChange={() => setKind("shared")} />
          <span><strong>공유 문서</strong><small>총무팀과 최고관리자를 위한 열람용 문서입니다.</small></span></label>
      </div>
    </fieldset>
    <Field title="문서 제목" name="title" maxLength={180} required />
    <Field title="내용"><textarea name="body" rows={9} maxLength={12000} required /></Field>
    <Field title="첨부 파일" name="attachments" type="file" multiple
      accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.hwp,.hwpx,.txt,.csv,.jpg,.jpeg,.png,.webp"
      onChange={(event) => {
        const files = Array.from(event.target.files);
        setAttachmentError(files.length > 5 || files.reduce((sum, file) => sum + file.size, 0) > 8 * 1024 * 1024
          ? "첨부는 최대 5개, 합계 8MB까지 가능합니다." : "");
      }} />
    <span className="muted">PDF·한글·오피스 문서·이미지 등 최대 5개, 합계 8MB</span>
    {attachmentError && <p className="approvalError" role="alert">{attachmentError}</p>}
    <div className="actions"><button disabled={pending || Boolean(attachmentError)}>{pending ? "저장 중…" : kind === "shared" ? "문서 공유" : kind === "review" ? "결재 요청" : "문서 올리기"}</button></div>
    {state?.error && <div ref={feedback} tabIndex={-1} className="notice approvalSubmissionFeedback"><ErrorText state={state} /></div>}
  </form>;
}

function ApprovalRejectionDialog({ documentId, backHref, onClose }) {
  const dialog = useRef(null);
  const titleId = useId();
  const [state, action, pending] = useActionState(decideApproval.bind(null, documentId, backHref), null);

  return <dialog className="portal memberRecordDialog approvalRejectionDialog" aria-labelledby={titleId}
    ref={(element) => {
      dialog.current = element;
      if (element && !element.open) element.showModal();
    }} onClose={onClose} onCancel={(event) => { if (pending) event.preventDefault(); }}>
    <h2 id={titleId}>문서 반려</h2>
    <form action={action} onReset={keepDraft} className="stack" aria-busy={pending}>
      <input type="hidden" name="operation" value="rejected" />
      <input type="hidden" name="myStep" value="confirmed" />
      <Field title="반려 사유"><textarea name="decisionNote" rows={5} maxLength={2000} required autoFocus /></Field>
      <ErrorText state={state} />
      <div className="actions">
        <button type="button" className="secondary" disabled={pending} onClick={() => dialog.current?.close()}>취소</button>
        <button type="submit" className="secondary approvalReject" disabled={pending}>{pending ? "반려 중…" : "반려"}</button>
      </div>
    </form>
  </dialog>;
}

export function ApprovalDecisionForm({ documentId, backHref, steps, mayDecide }) {
  const [state, action, pending] = useActionState(decideApproval.bind(null, documentId, backHref), null);
  const [selected, setSelected] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const rejectTrigger = useRef(null);
  return <><form action={action} onReset={keepDraft} className="approvalDecision" aria-label="결재 진행" aria-busy={pending}>
    <div className="approvalReviewerHeading"><h3>결재권자</h3><span>{steps.length}명</span></div>
    <ul className="approvalSteps">{steps.map((step) => <li key={step.position} data-mine={step.mine}>
      <label>
        <input type="checkbox" name={step.mine ? "myStep" : undefined} value="confirmed"
          disabled={!mayDecide || !step.mine || pending}
          checked={step.status === "approved" || (step.mine && mayDecide && selected)}
          onChange={(event) => setSelected(event.target.checked)} />
        <span><strong>{step.name}{step.mine && " (나)"}</strong><small>{step.role}{step.date && ` · ${step.date}`}</small></span>
      </label>
      <span className="approvalBadge" data-status={step.status}>{step.statusLabel}</span>
      {step.note && <p className="approvalStepNote"><strong>{step.status === "rejected" ? "반려 사유" : "결재 의견"}</strong>{"\n"}{step.note}</p>}
    </li>)}</ul>
    {mayDecide && <>
      <details><summary>결재 의견 (선택)</summary>
        <textarea aria-label="결재 의견" name="decisionNote" rows={3} maxLength={2000} />
      </details>
      <ErrorText state={state} />
      <div className="actions">
        <button type="submit" name="operation" value="approved" disabled={!selected || pending}>결재</button>
        <button ref={rejectTrigger} type="button" className="secondary approvalReject" aria-haspopup="dialog"
          disabled={!selected || pending} onClick={() => setRejecting(true)}>반려</button>
      </div>
    </>}
  </form>
  {mayDecide && rejecting && createPortal(
    <ApprovalRejectionDialog documentId={documentId} backHref={backHref} onClose={() => {
      setRejecting(false);
      rejectTrigger.current?.focus();
    }} />, document.body,
  )}</>;
}

export function ApprovalEditForm({ document, backHref, cancelHref }) {
  const [state, action, pending] = useActionState(editApproval.bind(null, document.id, backHref, document.title, document.body), null);
  return <form action={action} onReset={keepDraft} className="stack">
    <Field title="문서 제목" name="title" defaultValue={document.title} maxLength={Math.max(180, document.title.length)} required />
    <Field title="내용"><textarea name="body" rows={14} defaultValue={document.body} maxLength={Math.max(12000, document.body.length)} required /></Field>
    <ErrorText state={state} />
    <div className="actions"><button disabled={pending}>{pending ? "저장 중…" : "수정 저장"}</button><a href={cancelHref} className="action secondary">취소</a></div>
  </form>;
}

export function ApprovalDeleteForm({ documentId, backHref }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function confirmDelete(event) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/internal-approvals/documents/${documentId}`, { method: "DELETE" });
      if (response.status === 204) {
        window.location.replace(backHref + "&approvalNote=deleted");
        return;
      }
      const data = await response.json().catch(() => null);
      setError(data?.error || "삭제 결과를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } catch {
      setError("연결이 끊겨 삭제 결과를 확인하지 못했습니다. 다시 시도해 주세요.");
    }
    setPending(false);
  }

  if (!confirming) return <div className="actions">
    <button type="button" className="secondary approvalReject" onClick={() => setConfirming(true)}>삭제</button>
  </div>;
  return <form onSubmit={confirmDelete} className="stack" aria-busy={pending}>
    <p className="approvalError" role="status">이 문서를 삭제하시겠습니까?</p>
    {error && <p className="approvalError" role="alert">{error}</p>}
    <div className="actions">
      <button type="submit" className="secondary approvalReject" disabled={pending}>{pending ? "삭제 중…" : "삭제 확인"}</button>
      <button type="button" className="secondary" disabled={pending} onClick={() => { setError(""); setConfirming(false); }}>취소</button>
    </div>
  </form>;
}
