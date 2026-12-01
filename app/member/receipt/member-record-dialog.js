"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ClipboardCheck, FileText, X } from "lucide-react";
import PrintReceipt from "./[kind]/[id]/print-receipt";

export default function MemberRecordDialog({ receipt, registration, receiptUnavailable }) {
  const [view, setView] = useState(null);
  const trigger = useRef(null);
  const title = useRef(null);
  const titleId = useId();
  const receiptView = view === "receipt";
  const receiptLabel = "영수증 확인 및 출력";

  useEffect(() => {
    const dialog = title.current?.closest("dialog");
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    title.current.focus();
  }, [view]);

  function open(event, nextView) {
    trigger.current = event.currentTarget;
    setView(nextView);
  }

  return (
    <>
      {registration && (
        <button type="button" className="memberReceiptLink" aria-haspopup="dialog" onClick={(event) => open(event, "registration")}>
          <ClipboardCheck size={15} aria-hidden="true" />등록 확인
        </button>
      )}
      <button type="button" className="memberReceiptLink" aria-haspopup="dialog" disabled={!receipt}
        title={receiptUnavailable} onClick={(event) => open(event, "receipt")}>
        <FileText size={15} aria-hidden="true" />{receiptLabel}
      </button>
      {view && createPortal(
        <dialog className="portal memberRecordDialog" data-document={view} aria-labelledby={titleId} onClose={() => {
          setView(null);
          trigger.current?.focus();
        }}>
          <div className="memberRecordToolbar">
            <span id={titleId} ref={title} tabIndex={-1}>{receiptView ? "영수증 미리보기" : "학술대회 등록 확인"}</span>
            <button type="button" className="secondary" aria-label={receiptView ? "영수증 닫기" : "등록 확인 닫기"} onClick={(event) => event.currentTarget.closest("dialog").close()}>
              <X size={19} aria-hidden="true" />
            </button>
          </div>
          {receiptView ? receipt : registration}
          <div className="actions">
            {receiptView ? <PrintReceipt /> : receipt ? (
              <button type="button" onClick={() => setView("receipt")}>{receiptLabel}</button>
            ) : <p className="muted">{receiptUnavailable}</p>}
          </div>
        </dialog>,
        document.body,
      )}
    </>
  );
}
