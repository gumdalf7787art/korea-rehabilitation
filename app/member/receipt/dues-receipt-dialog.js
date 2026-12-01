"use client";

import { useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FileText, X } from "lucide-react";
import PrintReceipt from "./[kind]/[id]/print-receipt";

export default function DuesReceiptDialog({ children }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef(null);
  const titleId = useId();

  function mounted(dialog) {
    if (dialog && !dialog.open) dialog.showModal();
  }

  function closed() {
    setOpen(false);
    trigger.current?.focus();
  }

  return (
    <>
      <button type="button" className="memberReceiptLink" ref={trigger} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <FileText size={15} aria-hidden="true" />영수증 확인 및 출력
      </button>
      {open && createPortal(
        <dialog ref={mounted} className="portal duesReceiptDialog" aria-labelledby={titleId} onClose={closed}>
          <div className="duesReceiptToolbar">
            <span id={titleId}>영수증 미리보기</span>
            <button type="button" className="secondary" aria-label="영수증 닫기" onClick={(event) => event.currentTarget.closest("dialog").close()}>
              <X size={19} aria-hidden="true" />
            </button>
          </div>
          {children}
          <div className="actions"><PrintReceipt /></div>
        </dialog>,
        document.body,
      )}
    </>
  );
}
