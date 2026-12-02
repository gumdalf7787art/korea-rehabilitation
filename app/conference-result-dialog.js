"use client";

import { useEffect, useId, useRef, useState } from "react";

export function ConferenceCode({ code }) {
  const [status, setStatus] = useState("");
  return (
    <div className="conferenceCode">
      <strong>등록 확인 코드</strong>
      <code>{code}</code>
      <button className="secondary" type="button" onClick={async () => {
        try {
          await navigator.clipboard.writeText(code);
          setStatus("복사했습니다.");
        } catch {
          setStatus("코드를 선택해 복사해 주세요.");
        }
      }}>코드 복사</button>
      <span aria-live="polite">{status}</span>
    </div>
  );
}

export default function ConferenceResultDialog({ heading, children }) {
  const dialog = useRef(null);
  const headingId = useId();

  useEffect(() => {
    const modal = dialog.current;
    if (!modal.open) modal.showModal();
  }, []);

  function dismiss() {
    const url = new URL(window.location.href);
    if (url.searchParams.get("note") === "registered") {
      url.searchParams.delete("note");
      window.history.replaceState(window.history.state, "", url);
    }
    document.getElementById("conference-registration-heading")?.focus({ preventScroll: true });
  }

  return (
    <dialog ref={dialog} className="portal conferenceResultDialog" aria-labelledby={headingId} onClose={dismiss}>
      <h2 id={headingId}>{heading}</h2>
      {children}
      <button type="button" onClick={() => dialog.current.close()} autoFocus>닫기</button>
    </dialog>
  );
}
