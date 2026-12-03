"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Field } from "../../member/ui";
import { handoutAdminUrl } from "../management-url";
import { deleteHandoutFile, editHandoutFile } from "./actions";

function FileDialog({ slug, file, mode, onClose }) {
  const dialog = useRef(null);
  const titleId = useId();
  const deleting = mode === "delete";
  const [state, action, pending] = useActionState(deleting ? deleteHandoutFile.bind(null, slug, file.id)
    : editHandoutFile.bind(null, slug, file.id, file.title, file.position), null);
  const busy = pending || state?.saved;

  useEffect(() => {
    if (!state?.saved) return;
    const notice = deleting ? (state.cleanupPending ? "deleted-cleanup" : "deleted") : "edited";
    window.location.replace(handoutAdminUrl({ handout: slug, notice }) + "#handout-files");
  }, [state, deleting, slug]);

  return <dialog className="portal memberRecordDialog handoutFileDialog" aria-labelledby={titleId}
    ref={(element) => {
      dialog.current = element;
      if (element && !element.open) element.showModal();
    }} onClose={onClose} onCancel={(event) => { if (busy) event.preventDefault(); }}>
    <h2 id={titleId}>{deleting ? "강의안 파일 삭제" : "강의안 파일 정보 수정"}</h2>
    <form action={action} className="stack" aria-busy={busy} onReset={(event) => event.preventDefault()}>
      {deleting ? <p><strong>{file.title}</strong> 파일을 삭제하시겠습니까? 삭제하면 공개 목록과 다운로드 링크에서 내려갑니다.</p> : <>
        <Field title="파일 제목" name="title" defaultValue={file.title} maxLength={150} required autoFocus />
        <Field title="표시 순서" name="position" type="number" defaultValue={file.position} min={0} max={9999} step={1} required />
        <p className="muted">같은 자료 구분에서는 숫자가 작을수록 먼저 표시됩니다.</p>
      </>}
      {state?.error && <p className="handoutError" role="alert">{state.error}</p>}
      <div className="actions">
        <button type="button" className="secondary" autoFocus={deleting} disabled={busy} onClick={() => dialog.current?.close()}>취소</button>
        <button type="submit" className={deleting ? "secondary handoutDelete" : undefined} disabled={busy}>
          {deleting ? (busy ? "삭제 중…" : "파일 삭제") : (busy ? "저장 중…" : "저장")}
        </button>
      </div>
    </form>
  </dialog>;
}

export default function HandoutFileControls({ slug, file }) {
  const [mode, setMode] = useState("");
  const trigger = useRef(null);

  return <>
    {[["edit", "수정"], ["delete", "삭제"]].map(([value, label]) =>
      <button key={value} type="button" className={value === "delete" ? "secondary handoutDelete" : "secondary"}
        aria-haspopup="dialog" aria-label={`${file.title} ${label}`}
        onClick={(event) => { trigger.current = event.currentTarget; setMode(value); }}>{label}</button>)}
    {mode && createPortal(<FileDialog slug={slug} file={file} mode={mode} onClose={() => {
      setMode("");
      trigger.current?.focus();
    }} />, document.body)}
  </>;
}
