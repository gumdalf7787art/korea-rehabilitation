"use client";

import Link from "next/link";
import { useActionState } from "react";
import "./board-admin-tools.css";

function PostOperation({ action, children, confirmDelete = false }) {
  const [result, submit, pending] = useActionState(action, null);
  return <form action={submit}>
    <button type={confirmDelete ? "button" : "submit"} className={confirmDelete ? "boardToolsDelete" : undefined}
      disabled={pending} onClick={confirmDelete ? (event) => {
        if (window.confirm("이 게시물을 삭제하시겠습니까? 삭제한 게시물은 복구할 수 없습니다.")) {
          event.currentTarget.form.requestSubmit();
        }
      } : undefined}>{children}</button>
    {result?.error && <p role="alert">{result.error}</p>}
  </form>;
}

export default function BoardAdminButtons({ title, edit, hidden, visibility, remove }) {
  return <div className="boardTools boardToolsFooter" role="group" aria-label={title + " 관리"}>
    {hidden && <span className="boardToolsPrivate">비공개</span>}
    <Link href={edit}>수정</Link>
    <PostOperation action={visibility}>{hidden ? "다시 공개" : "비공개"}</PostOperation>
    <PostOperation action={remove} confirmDelete>삭제</PostOperation>
  </div>;
}
