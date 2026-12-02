"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import WritingEditor from "@gumdalf7787art/website-writing-module/editor";
import "@gumdalf7787art/website-writing-module/editor.css";
import { Field } from "../member/ui";
import { changeBoardPost, submitBoardPost } from "./board-post-actions";
import { isCommunityBoard } from "../../lib/public-boards";

export default function BoardPostForm({ board, name, post, initialBlocks, mediaBaseUrl, back, actions, imported = false }) {
  const [title, setTitle] = useState(post?.title || "");
  const [details, setDetails] = useState({
    summary: post?.summary || "", effective: post?.effective_on || "", source: post?.source_url || "",
  });
  const [blocks, setBlocks] = useState(initialBlocks);
  const [uploading, setUploading] = useState(false);
  const [result, save, pending] = useActionState(
    actions?.save || submitBoardPost.bind(null, board, post?.id, post?.updated_at), null);
  const [changeResult, change, changing] = useActionState(
    actions?.change || changeBoardPost.bind(null, board, post?.id, post?.updated_at), null);
  const hasArticleDetails = !imported && (board === "notices" || board === "insurance");
  const detailInput = (name) => ({
    name, value: details[name],
    onChange: (event) => setDetails({ ...details, [name]: event.target.value }),
  });

  async function uploadImage(file) {
    const uploadUrl = board === "consult" ? mediaBaseUrl + "?board=consult" : mediaBaseUrl;
    const response = await fetch(uploadUrl, { method: "POST", body: file }).catch(() => null);
    const data = await response?.json().catch(() => null);
    if (!response?.ok || !data?.key) throw new Error(data?.error || "이미지를 올리지 못했습니다. 다시 시도해 주세요.");
    return { key: data.key };
  }

  return <section className="box boardPostCompose">
    <div className="boardAdminHeading">
      <h2>{name} {post ? "글 편집" : "글 작성"}</h2>
      <Link href={back}>목록으로</Link>
    </div>
    <form action={save} className="stack" aria-busy={pending || uploading} onReset={(event) => event.preventDefault()}>
      <input type="hidden" name="blocks" value={JSON.stringify(blocks)} />
      <Field title="제목" name="title" value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={200} />
      {isCommunityBoard(board) && <p className="muted">{board === "consult"
        ? "제목은 공개됩니다. 본문과 답변은 작성자와 관리자만 볼 수 있습니다."
        : "게시물은 누구나 볼 수 있습니다. 개인을 식별할 수 있는 정보는 입력하지 마세요."}</p>}
      {hasArticleDetails && <Field title="요약 (선택)"><textarea {...detailInput("summary")} rows={2} maxLength={500} /></Field>}
      {board === "gallery" && !imported && <p className="muted">본문의 첫 사진을 게시물 대표 사진으로 사용합니다.</p>}
      <WritingEditor blocks={blocks} title={title} onChange={setBlocks} uploading={uploading} locked={pending}
        setUploading={setUploading} uploadImage={uploadImage} mediaBaseUrl={mediaBaseUrl} />
      {hasArticleDetails && <div className="pair">
        <Field title="시행일 (선택)" {...detailInput("effective")} type="date" />
        <Field title="원문 주소 (선택)" {...detailInput("source")} type="url" maxLength={1800} />
      </div>}
      {result?.error && <p className="notice" role="alert">{result.error}</p>}
      <div className="actions">
        <button disabled={uploading || pending || changing}>{pending ? "저장 중…" : "게시물 저장"}</button>
      </div>
    </form>
    {post && <form action={change} className="boardPostStatus" aria-busy={changing}>
      <p>공개 상태 <strong>{post.published ? "공개" : "비공개"}</strong></p>
      {changeResult?.error && <p className="notice" role="alert">{changeResult.error}</p>}
      <div className="actions">
        <button className="secondary" name="operation" value={post.published ? "hide" : "publish"}
          disabled={uploading || pending || changing}>{post.published ? "비공개로 전환" : "공개로 전환"}</button>
        <button className="boardPostDelete" name="operation" value="delete" disabled={uploading || pending || changing}
          onClick={(event) => {
            if (!window.confirm("이 게시물을 삭제하시겠습니까? 삭제한 게시물은 복구할 수 없습니다.")) event.preventDefault();
          }}>게시물 삭제</button>
      </div>
    </form>}
  </section>;
}
