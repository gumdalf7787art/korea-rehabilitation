"use client";

import { useEffect, useId, useRef } from "react";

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
