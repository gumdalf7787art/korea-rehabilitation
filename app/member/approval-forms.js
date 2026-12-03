"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Field } from "./ui";
import { decideApproval, saveApprovalLine, saveApprovalSubmitter, submitApproval } from "./approval-actions";

const keepDraft = (event) => event.preventDefault();

function ErrorText({ state }) {
  return state?.error ? <p className="approvalError" role="alert">{state.error}</p> : null;
}

function MemberPicker({ title, name, initialMember }) {
  const [selected, setSelected] = useState(initialMember);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);
  const search = useRef(null);
  const term = query.trim();

  useEffect(() => {
    if (!term || selected) return;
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
  }, [term, selected]);

  const label = (member) => [...new Set([member.name, member.nickname, member.username].filter(Boolean))].join(" · ");
  const current = results?.term === term ? results : null;
  return <div className="approvalMemberPicker">
    <input type="hidden" name={name} value={selected?.id || ""} />
    <Field title={title}>
      <input ref={search} type="search" value={selected ? label(selected) : query} readOnly={Boolean(selected)}
        maxLength={50} autoComplete="off" placeholder="이름 또는 닉네임 검색"
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => { if (event.key === "Enter" && !event.nativeEvent.isComposing) event.preventDefault(); }} />
    </Field>
    {selected ? <button type="button" className="secondary approvalPickerReset" onClick={() => {
      setSelected(null); setQuery(""); setResults(null); search.current?.focus();
    }}>다시 선택</button> : term && <>
      {current?.members?.length > 0 && <ul className="approvalMemberResults" aria-label={title + " 검색 결과"}>
        {current.members.map((member) => <li key={member.id}>
          <button type="button" className="secondary" onClick={() => { setSelected(member); search.current?.focus(); }}>{label(member)}</button>
        </li>)}
      </ul>}
      <span className="muted" role="status">{!current ? "검색 중…" : current.error ? "회원 검색에 실패했습니다. 다시 입력해 주세요."
        : current.more ? "검색어를 더 입력하면 결과를 좁힐 수 있습니다."
          : current.members.length === 0 ? "일치하는 회원이 없습니다." : `${current.members.length}명 검색됨`}</span>
    </>}
  </div>;
}

export function ApprovalSubmitterForm({ revision, label, member }) {
  const [state, action, pending] = useActionState(saveApprovalSubmitter, null);
  return <form action={action} onReset={keepDraft} className="stack" aria-busy={pending}>
    <input type="hidden" name="revision" value={revision || ""} />
    <div className="pair approvalSubmitterFields">
      <Field title="상신 담당자 직책" name="submitterLabel" defaultValue={label || "사무국장"} maxLength={50} required />
      <MemberPicker title="상신 담당자 회원 검색" name="submitterId" initialMember={member} />
    </div>
    <ErrorText state={state} />
    <div className="actions"><button disabled={pending}>{pending ? "저장 중…" : "상신 담당자 저장"}</button></div>
  </form>;
}

export function ApprovalLineForm({ revision, approvers }) {
  const [state, action, pending] = useActionState(saveApprovalLine, null);
  const [roles, setRoles] = useState(() => (approvers.length ? approvers : [
    { label: "회장" }, { label: "총무부회장" }, { label: "총무이사" },
  ]).map((item, i) => ({ ...item, key: i })));
  const nextKey = useRef(roles.length);
  return <form action={action} onReset={keepDraft} className="stack" aria-busy={pending}>
    <input type="hidden" name="revision" value={revision || ""} />
    <ul className="approvalLine">
      {roles.map((role, i) => <li key={role.key}>
        <Field title="결재자 직책" name="approverLabel" defaultValue={role.label} maxLength={50} required />
        <MemberPicker title={`결재자 ${i + 1} 회원 검색`} name="approverId" initialMember={role.member} />
        <div className="actions approvalOrder">
          <button type="button" className="secondary" aria-label={`결재자 ${i + 1} 삭제`} disabled={roles.length === 1 || pending}
            onClick={() => setRoles((current) => current.filter((item) => item.key !== role.key))}>삭제</button>
        </div>
      </li>)}
    </ul>
    <ErrorText state={state} />
    <div className="actions">
      <button type="button" className="secondary" disabled={roles.length >= 12 || pending}
        onClick={() => { const key = nextKey.current++; setRoles((current) => [...current, { key }]); }}>결재자 추가</button>
      <button disabled={pending}>{pending ? "저장 중…" : "결재 라인 저장"}</button>
    </div>
  </form>;
}

export function ApprovalCompletionNotice() {
  const notice = useRef(null);
  useEffect(() => { notice.current?.focus(); }, []);
  return <div ref={notice} tabIndex={-1} className="notice approvalCompletion" role="status">
    <strong>문서 상신이 완료되었습니다.</strong>
    <p>아래 결재 라인에서 결재자와 진행 상태를 확인할 수 있습니다.</p>
  </div>;
}

export function ApprovalSubmissionForm({ documentId, hasReviewers, settingsHref }) {
  const [state, action, pending] = useActionState(submitApproval, null);
  const [attachmentError, setAttachmentError] = useState("");
  const feedback = useRef(null);
  useEffect(() => { if (state?.error) feedback.current?.focus(); }, [state]);
  return <form action={action} onReset={keepDraft} className="stack" aria-busy={pending}>
    <input type="hidden" name="documentId" value={documentId} />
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
    <div className="actions"><button disabled={pending || Boolean(attachmentError)}>{pending ? "상신 중…" : "결재 올리기"}</button></div>
    {(state?.error || !hasReviewers) && <div ref={feedback} tabIndex={-1} className="notice approvalSubmissionFeedback">
      {state?.error ? <p className="approvalError" role="alert">{state.error}</p>
        : <p>현재 지정된 결재자가 없습니다. 실제 상신에는 결재 라인 설정이 필요합니다.</p>}
      {settingsHref && (state?.needsLine || !hasReviewers) && <a href={settingsHref} target="_blank" rel="noopener" className="action secondary">
        결재 라인 설정 열기 (새 탭)
      </a>}
    </div>}
  </form>;
}

export function ApprovalDecisionForm({ documentId }) {
  const [state, action, pending] = useActionState(decideApproval.bind(null, documentId), null);
  return <form action={action} onReset={keepDraft} className="stack" aria-busy={pending}>
    <Field title="결재 의견 (반려 시 필수)"><textarea name="decisionNote" rows={3} maxLength={2000} /></Field>
    <ErrorText state={state} />
    <div className="actions">
      <button name="operation" value="approved" disabled={pending}>승인</button>
      <button name="operation" value="rejected" className="secondary approvalReject" disabled={pending}>반려</button>
    </div>
  </form>;
}
