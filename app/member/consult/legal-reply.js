import Link from "next/link";
import { CornerDownRight, LockKeyhole } from "lucide-react";
import { dateKR } from "../../../lib/portal";
import WritingContent from "@gumdalf7787art/website-writing-module/renderer";
import { communityMediaBase } from "../../../lib/board-posts";
import { Note } from "../ui";
import { completeLegalReply } from "./legal-reply-actions";
import ReplyEditor from "./reply-editor";
import "./legal-reply.css";

export function LegalPostAccess({ path, signedIn }) {
  return <section className="legalPostAccess" aria-label="법률상담 열람 안내">
    <LockKeyhole size={20} aria-hidden="true" />
    <p>본문과 답변은 작성자와 관리자만 볼 수 있습니다.</p>
    {!signedIn && <Link href={"/member/login?next=" + encodeURIComponent(path)}>로그인</Link>}
  </section>;
}

export function CommunityReply({ board, postId, reply, legal, staff, note }) {
  return <section className="legalReply portal" aria-labelledby="legalReplyHeading">
    <h2 id="legalReplyHeading">답변</h2>
    {staff && <Note code={note} />}
    {reply ? <div className="legalReplyEntry">
      <CornerDownRight size={19} aria-hidden="true" />
      <div>
        <div className="legalReplyMeta"><strong>관리자 답변</strong><time dateTime={reply.updatedAt}>{dateKR(reply.updatedAt)}</time></div>
        <WritingContent blocks={reply.blocks} mediaBaseUrl={communityMediaBase} />
      </div>
    </div> : <p className="muted">등록된 답변이 없습니다.</p>}
    {staff && <>
      <ReplyEditor key={reply?.updatedAt || postId} board={board} postId={postId} reply={reply} mediaBaseUrl={communityMediaBase} />
      {reply && legal && !legal.answered && <form action={completeLegalReply.bind(null, postId)} className="actions legalReplyComplete">
        <button type="submit" className="secondary">답변 완료</button>
      </form>}
    </>}
  </section>;
}
