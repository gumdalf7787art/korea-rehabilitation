"use client";

import { useActionState, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { withdrawMember } from "./actions";
import { Field } from "./ui";

function WithdrawalDialog({ onClose }) {
  const dialog = useRef(null);
  const titleId = useId();
  const descriptionId = useId();
  const [error, action, pending] = useActionState(withdrawMember, "");

  return (
    <dialog className="portal memberRecordDialog memberWithdrawalDialog"
      aria-labelledby={titleId} aria-describedby={descriptionId}
      ref={(element) => {
        dialog.current = element;
        if (element && !element.open) element.showModal();
      }}
      onClose={onClose}
      onCancel={(event) => { if (pending) event.preventDefault(); }}>
      <h2 id={titleId}>정말 탈퇴하시겠습니까?</h2>
      <p id={descriptionId}>
        탈퇴하면 계정과 회원 정보가 삭제되고, 모든 기기에서 로그아웃됩니다.
        기존 납부·등록 및 상담 처리 기록은 사무국에서 보관합니다.
      </p>
      <form className="stack" action={action}>
        <Field title="현재 비밀번호" name="password" type="password" autoComplete="current-password"
          required maxLength={128} autoFocus />
        {error && <p className="memberWithdrawalError" role="alert">{error}</p>}
        <div className="actions">
          <button type="button" className="secondary" disabled={pending} onClick={() => dialog.current?.close()}>취소</button>
          <button className="memberWithdrawalConfirm" type="submit" disabled={pending}>
            {pending ? "처리 중…" : "탈퇴하기"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export default function WithdrawDialog() {
  const [open, setOpen] = useState(false);
  const trigger = useRef(null);
  return (
    <>
      <button ref={trigger} type="button" className="secondary memberWithdrawalTrigger"
        aria-haspopup="dialog" onClick={() => setOpen(true)}>회원 탈퇴</button>
      {open && createPortal(
        <WithdrawalDialog onClose={() => {
          setOpen(false);
          trigger.current?.focus();
        }} />,
        document.body,
      )}
    </>
  );
}
