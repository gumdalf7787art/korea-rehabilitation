"use client";

import { useActionState, useState } from "react";
import WritingEditor from "@gumdalf7787art/website-writing-module/editor";
import "@gumdalf7787art/website-writing-module/editor.css";
import { uploadEditorImage } from "../../writing-image-upload";
import { saveCommunityReply } from "./legal-reply-actions";

export default function ReplyEditor({ board, postId, reply, mediaBaseUrl }) {
  const [blocks, setBlocks] = useState(reply?.blocks || []);
  const [uploading, setUploading] = useState(false);
  const [result, save, pending] = useActionState(saveCommunityReply.bind(null, board, postId, reply?.updatedAt), null);
  const uploadUrl = board === "consult" ? mediaBaseUrl + "?board=consult" : mediaBaseUrl;
  const title = reply ? "답변 수정" : "답변 작성";
  return <form action={save} className="stack legalReplyForm" aria-label={title}
    aria-busy={pending || uploading} onReset={(event) => event.preventDefault()}>
    <h3>{title}</h3>
    <input type="hidden" name="blocks" value={JSON.stringify(blocks)} />
    <WritingEditor blocks={blocks} title="관리자 답변" onChange={setBlocks}
      locked={pending} uploading={uploading} setUploading={setUploading}
      uploadImage={uploadEditorImage.bind(null, uploadUrl)} mediaBaseUrl={mediaBaseUrl} />
    {result?.error && <p className="notice" role="alert">{result.error}</p>}
    <div className="actions">
      <button type="submit" disabled={uploading || pending}>{pending ? "저장 중…" : reply ? "답변 수정 저장" : "답변 등록"}</button>
    </div>
  </form>;
}
