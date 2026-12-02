import Link from "next/link";
import { PenLine } from "lucide-react";
import { boardMediaBase, boardPostBlocks, boardPostPath, communityMediaBase, managedBoardPosts, readBoardPost } from "../../lib/board-posts";
import { Empty, Field } from "../member/ui";
import BoardPostForm from "./board-post-form";
import { boardAdmin, boardAdminUrl } from "./board-navigation";
import { isCommunityBoard, publicBoardUrl } from "../../lib/public-boards";
import { changePublicBoardPost, savePublicBoardPost } from "./board-post-actions";

const per = 25;

export function isBoardComposing(query) {
  return query.write === "1" || typeof query.edit === "string";
}

export default async function BoardPostManager({ db, board, query, publicPage = false }) {
  const { title: name, tab, params } = boardAdmin[board];
  const back = publicPage ? publicBoardUrl(board) : boardAdminUrl(board);
  if (isBoardComposing(query)) {
    const post = typeof query.edit === "string" ? await readBoardPost(db, board, query.edit) : null;
    if (query.edit && !post) return <section className="box"><Empty>게시물을 찾을 수 없습니다.</Empty><Link href={back}>목록으로</Link></section>;
    const actions = publicPage ? {
      save: savePublicBoardPost.bind(null, board, post?.id, post?.updated_at),
      change: changePublicBoardPost.bind(null, board, post?.id, post?.updated_at),
    } : undefined;
    return <BoardPostForm key={post?.id || board} board={board} name={name} post={post} actions={actions}
      initialBlocks={boardPostBlocks(post)} mediaBaseUrl={isCommunityBoard(board) ? communityMediaBase : boardMediaBase} back={back} />;
  }
  const q = typeof query.authoredQ === "string" ? query.authoredQ.trim().slice(0, 120) : "";
  const page = Math.min(10000, Math.max(1, parseInt(query.authoredPage, 10) || 1));
  const rows = await managedBoardPosts(db, board, q, (page - 1) * per, per + 1);
  const pager = (p) => boardAdminUrl(board, { ...(q && { authoredQ: q }), authoredPage: p });
  return <section className="box boardAdminPosts">
    <div className="boardAdminHeading">
      <h2>{name} 게시물</h2>
      <Link className="action" href={boardAdminUrl(board, { write: "1" })}>
        <PenLine size={16} aria-hidden="true" />{name} 글 작성
      </Link>
    </div>
    <form className="boardAdminSearch" action="/member">
      <input type="hidden" name="view" value="manage" />
      <input type="hidden" name="tab" value={tab} />
      {Object.entries(params).map(([key, value]) => <input key={key} type="hidden" name={key} value={value} />)}
      <Field title="작성한 게시물 검색" name="authoredQ" type="search" defaultValue={q} maxLength={120} />
      <button>검색</button>
    </form>
    {rows.length ? <ul className="rows boardAdminRows">{rows.slice(0, per).map((post) => (
      <li key={post.id}>
        <div><strong>{post.title}</strong><p className="muted">{post.updated_at.slice(0, 10)} · {post.published ? "공개" : "비공개"}</p></div>
        <div className="actions">
          {Boolean(post.published) && <Link href={boardPostPath(board, post.id)}>열기</Link>}
          <Link className="secondary" href={boardAdminUrl(board, { edit: post.id })}>편집</Link>
        </div>
      </li>
    ))}</ul> : <Empty>{q ? "검색 조건에 맞는 게시물이 없습니다." : "작성한 게시물이 없습니다."}</Empty>}
    {(page > 1 || rows.length > per) && <nav className="actions" aria-label="작성 게시물 페이지">
      {page > 1 && <Link href={pager(page - 1)}>이전</Link>}<span>{page}페이지</span>
      {rows.length > per && <Link href={pager(page + 1)}>다음</Link>}
    </nav>}
  </section>;
}
