"use client";

import { useActionState, useRef, useState } from "react";
import { Field } from "./ui";
import { decideApproval, saveApprovalLine, submitApproval } from "./approval-actions";

const keepDraft = (event) => event.preventDefault();

function ErrorText({ state }) {
  return state?.error ? <p className="approvalError" role="alert">{state.error}</p> : null;
}

export function ApprovalLineForm({ settings }) {
  const [state, action, pending] = useActionState(saveApprovalLine, null);
  const [roles, setRoles] = useState(() => (settings?.approvers.length ? settings.approvers : [
    { label: "회장" }, { label: "총무부회장" }, { label: "총무이사" },
  ]).map((item, i) => ({ ...item, key: i })));
  const nextKey = useRef(roles.length);
  function reorder(i, offset) {
    setRoles((current) => {
      const next = [...current];
      [next[i], next[i + offset]] = [next[i + offset], next[i]];
      return next;
    });
  }
  return <form action={action} onReset={keepDraft} className="stack" aria-busy={pending}>
    <input type="hidden" name="revision" value={settings?.revision || ""} />
    <div className="pair">
      <Field title="상신 담당자 직책" name="submitterLabel" defaultValue={settings?.submitter_label || "사무국장"} maxLength={50} required />
      <Field title="상신 담당자 회원 아이디" name="submitterUsername" defaultValue={settings?.submitterUsername} maxLength={24} required />
    </div>
    <h3>결재 순서</h3>
    <ol className="approvalLine">
      {roles.map((role, i) => <li key={role.key}>
        <strong>{i + 1}단계</strong>
        <Field title="결재자 직책" name="approverLabel" defaultValue={role.label} maxLength={50} required />
        <Field title="결재자 회원 아이디" name="approverUsername" defaultValue={role.username} maxLength={24} required />
        <div className="actions approvalOrder">
          <button type="button" className="secondary" aria-label={`${i + 1}단계 위로`} disabled={i === 0 || pending} onClick={() => reorder(i, -1)}>↑</button>
          <button type="button" className="secondary" aria-label={`${i + 1}단계 아래로`} disabled={i === roles.length - 1 || pending} onClick={() => reorder(i, 1)}>↓</button>
          <button type="button" className="secondary" disabled={roles.length === 1 || pending}
            onClick={() => setRoles((current) => current.filter((item) => item.key !== role.key))}>삭제</button>
        </div>
      </li>)}
    </ol>
    <ErrorText state={state} />
    <div className="actions">
      <button type="button" className="secondary" disabled={roles.length >= 12 || pending}
        onClick={() => { const key = nextKey.current++; setRoles((current) => [...current, { key }]); }}>결재 단계 추가</button>
      <button disabled={pending}>{pending ? "저장 중…" : "결재선 저장"}</button>
    </div>
  </form>;
}

export function ApprovalSubmissionForm({ documentId }) {
  const [state, action, pending] = useActionState(submitApproval, null);
  const [attachmentError, setAttachmentError] = useState("");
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
    <ErrorText state={state} />
    <div className="actions"><button disabled={pending || Boolean(attachmentError)}>{pending ? "상신 중…" : "결재 올리기"}</button></div>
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
