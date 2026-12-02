import Link from "next/link";
import { CornerDownRight, LockKeyhole } from "lucide-react";
import { dateKR } from "../../../lib/portal";
import { Field, Note } from "../ui";
import { completeLegalReply, saveLegalReply } from "./legal-reply-actions";
import "./legal-reply.css";

export function LegalPostAccess({ path, signedIn }) {
  return <section className="legalPostAccess" aria-label="법률상담 열람 안내">
    <LockKeyhole size={20} aria-hidden="true" />
    <p>본문과 답변은 작성자와 관리자만 볼 수 있습니다.</p>
    {!signedIn && <Link href={"/member/login?next=" + encodeURIComponent(path)}>로그인</Link>}
  </section>;
}

export function LegalReply({ post, staff, note }) {
  return <section className="legalReply portal" aria-labelledby="legalReplyHeading">
    <h2 id="legalReplyHeading">답변</h2>
    {staff && <Note code={note} />}
    {post.reply ? <div className="legalReplyEntry">
      <CornerDownRight size={19} aria-hidden="true" />
      <div>
        <div className="legalReplyMeta"><strong>관리자 답변</strong><time dateTime={post.repliedAt}>{dateKR(post.repliedAt)}</time></div>
        <p>{post.reply}</p>
      </div>
    </div> : <p className="muted">등록된 답변이 없습니다.</p>}
    {staff && <>
      <form action={saveLegalReply.bind(null, post.id)} className="stack legalReplyForm">
        <Field title={post.reply ? "답변 수정" : "답변 작성"}>
          <textarea name="reply" defaultValue={post.reply || ""} maxLength={5000} rows={5} required />
        </Field>
        <div className="actions"><button type="submit">{post.reply ? "답변 수정 저장" : "답변 등록"}</button></div>
      </form>
      {post.reply && !post.answered && <form action={completeLegalReply.bind(null, post.id)} className="actions legalReplyComplete">
        <button type="submit" className="secondary">답변 완료</button>
      </form>}
    </>}
  </section>;
}
