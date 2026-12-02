"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import WritingEditor from "@gumdalf7787art/website-writing-module/editor";
import "@gumdalf7787art/website-writing-module/editor.css";
import { Field } from "../member/ui";
import { submitBoardPost } from "./board-post-actions";

export default function BoardPostForm({ board, name, post, initialBlocks, mediaBaseUrl, back }) {
  const [title, setTitle] = useState(post?.title || "");
  const [details, setDetails] = useState({
    summary: post?.summary || "", effective: post?.effective_on || "", source: post?.source_url || "",
  });
  const [published, setPublished] = useState(Boolean(post?.published));
  const [blocks, setBlocks] = useState(initialBlocks);
  const [uploading, setUploading] = useState(false);
  const [result, save, pending] = useActionState(submitBoardPost.bind(null, board, post?.id, post?.updated_at), null);
  const hasArticleDetails = board === "notices" || board === "insurance";
  const detailInput = (name) => ({
    name, value: details[name],
    onChange: (event) => setDetails({ ...details, [name]: event.target.value }),
  });

  async function uploadImage(file) {
    const response = await fetch(mediaBaseUrl, { method: "POST", body: file }).catch(() => null);
    const data = await response?.json().catch(() => null);
    if (!response?.ok || !data?.key) throw new Error(data?.error || "이미지를 올리지 못했습니다. 다시 시도해 주세요.");
    return { key: data.key };
  }

  return <section className="box boardPostCompose">
    <div className="boardAdminHeading">
      <h2>{name} {post ? "글 수정" : "글 작성"}</h2>
      <Link href={back}>목록으로</Link>
    </div>
    <form action={save} className="stack" aria-busy={pending || uploading} onReset={(event) => event.preventDefault()}>
      <input type="hidden" name="blocks" value={JSON.stringify(blocks)} />
      <Field title="제목" name="title" value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={200} />
      {hasArticleDetails && <Field title="요약 (선택)"><textarea {...detailInput("summary")} rows={2} maxLength={500} /></Field>}
      {board === "gallery" && <p className="muted">본문의 첫 사진을 게시물 대표 사진으로 사용합니다.</p>}
      <WritingEditor blocks={blocks} title={title} onChange={setBlocks} uploading={uploading} locked={pending}
        setUploading={setUploading} uploadImage={uploadImage} mediaBaseUrl={mediaBaseUrl} />
      {hasArticleDetails && <div className="pair">
        <Field title="시행일 (선택)" {...detailInput("effective")} type="date" />
        <Field title="원문 주소 (선택)" {...detailInput("source")} type="url" maxLength={1800} />
      </div>}
      {result?.error && <p className="notice" role="alert">{result.error}</p>}
      <div className="actions">
        <label><input type="checkbox" name="publish" checked={published} onChange={(event) => setPublished(event.target.checked)} /> 홈페이지에 공개</label>
        <button disabled={uploading || pending}>{pending ? "저장 중…" : "게시물 저장"}</button>
      </div>
    </form>
  </section>;
}
