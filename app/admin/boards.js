import Link from "next/link";
import { redirect } from "next/navigation";
import { articles, galleryPosts } from "../../lib/content";
import { hiddenBoardPaths } from "../../lib/site-management";
import { getMedicalNews } from "../../lib/medical-news";
import { fields, portalEnv, requireStaff, withNote } from "../../lib/portal";
import { Empty, Field, Note } from "../member/ui";
import { boardAdminUrl } from "./board-navigation";
import BoardPostManager, { isBoardComposing } from "./board-post-manager";
import { managementUrl } from "./management-url";

const boards = {
  notices: { title: "공지사항", path: "/news/notices" },
  insurance: { title: "보험", path: "/insurance/notices" },
  gallery: { title: "포토갤러리", path: "/news/gallery" },
  medical: { title: "최근 의료계 뉴스", path: "/member/medical-news" },
};

export function managedImportedBoard(value) {
  return typeof value === "string" && Object.hasOwn(boards, value) ? value : "notices";
}

async function importedPosts(db, board) {
  if (board === "medical") return (await getMedicalNews()).map(({ href: path, title, date }) => ({ path, title, date }));
  const prefix = boards[board].path + "/";
  const staticPosts = (board === "gallery" ? galleryPosts : articles).filter(({ path }) => path.startsWith(prefix));
  if (board === "gallery") return staticPosts;
  const { results } = await db.prepare("SELECT uid,title,date,source_url FROM legacy_board_posts WHERE board=?")
    .bind(board).all();
  const sources = new Set(results.map(({ source_url }) => source_url));
  return [...staticPosts.filter(({ source }) => !sources.has(source)), ...results.map((row) => ({
    ...row, path: prefix + "legacy-" + row.uid,
    aliases: staticPosts.filter(({ source }) => source === row.source_url).map(({ path }) => path),
  }))]
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
}

async function toggleImported(form) {
  "use server";
  await requireStaff();
  const { DB } = await portalEnv();
  const board = fields(form, "board");
  const path = fields(form, "path");
  const q = fields(form, "q").slice(0, 120);
  const match = Object.hasOwn(boards, board) && (await importedPosts(DB, board)).find((row) => row.path === path);
  if (!match) withNote(managementUrl("boards"), "missing");
  const statement = form.has("show")
    ? "DELETE FROM hidden_board_posts WHERE path=?"
    : "INSERT OR IGNORE INTO hidden_board_posts(path) VALUES(?)";
  await DB.batch([path, ...(match.aliases || [])].map((key) => DB.prepare(statement).bind(key)));
  withNote(managementUrl("boards", { board, q, p: fields(form, "p") }), "saved");
}

export default async function BoardManagement({ db, query }) {
  if (query.board === "editor") {
    const id = typeof query.edit === "string" ? query.edit : "";
    const post = id ? await db.prepare("SELECT section FROM articles WHERE id=?").bind(id).first() : null;
    const board = post?.section === "insurance" || (!post && query.section === "insurance") ? "insurance" : "notices";
    redirect(boardAdminUrl(board, id ? { edit: id } : { write: "1" }));
  }
  const board = managedImportedBoard(query.board);
  const composing = board !== "medical" && isBoardComposing(query);
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 120) : "";
  const [rows, hidden] = composing ? [[], new Set()] : await Promise.all([importedPosts(db, board), hiddenBoardPaths()]);
  const found = rows.filter(({ title }) => title.toLowerCase().includes(q.toLowerCase()));
  const page = Math.min(Math.max(1, Math.ceil(found.length / 25)), Math.max(1, parseInt(query.p, 10) || 1));
  return <>
    <Note code={query.note} />
    {board !== "medical" && <BoardPostManager {...{ db, board, query }} />}
    {!composing && <section className="box boardAdminPosts">
      <h2>{boards[board].title} {board === "medical" ? "기사 노출 관리" : "이관 게시물"}</h2>
      <form className="boardAdminSearch" action="/member">
        <input type="hidden" name="view" value="manage" />
        <input type="hidden" name="tab" value="boards" />
        <input type="hidden" name="board" value={board} />
        <Field title="제목 검색" name="q" type="search" maxLength={120} defaultValue={q} />
        <button>검색</button>
      </form>
      {found.length ? <ul className="rows boardAdminRows">{found.slice((page - 1) * 25, page * 25).map((row) => (
        <li key={row.path}>
          <div>
            {hidden.has(row.path) ? <strong>{row.title}</strong> : <Link href={row.path}>{row.title}</Link>}
            <p className="muted">{row.date} · {hidden.has(row.path) ? "숨김" : "표시"}</p>
          </div>
          <form action={toggleImported}>
            <input type="hidden" name="board" value={board} />
            <input type="hidden" name="path" value={row.path} />
            <input type="hidden" name="q" value={q} />
            <input type="hidden" name="p" value={page} />
            {hidden.has(row.path) && <input type="hidden" name="show" value="1" />}
            <button className="secondary">{hidden.has(row.path) ? "다시 표시" : "숨기기"}</button>
          </form>
        </li>
      ))}</ul> : <Empty>표시할 게시물이 없습니다.</Empty>}
      {(page > 1 || found.length > page * 25) && <nav className="actions" aria-label="이관 게시물 페이지">
        {page > 1 && <Link href={boardAdminUrl(board, { q, p: page - 1 })}>이전</Link>}
        {found.length > page * 25 && <Link href={boardAdminUrl(board, { q, p: page + 1 })}>다음</Link>}
      </nav>}
    </section>}
  </>;
}
