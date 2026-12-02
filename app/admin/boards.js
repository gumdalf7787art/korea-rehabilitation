import Link from "next/link";
import { redirect } from "next/navigation";
import { articles, galleryPosts } from "../../lib/content";
import { hiddenBoardPaths } from "../../lib/site-management";
import { importedBoardEdits } from "../../lib/imported-board-edits";
import { legacyPostPage } from "../../lib/legacy-board-store";
import { boardMediaBase, boardPostBlocks, prepareBoardContent } from "../../lib/board-posts";
import { getMedicalNews } from "../../lib/medical-news";
import { fields, portalEnv, requireStaff, timestamp, withNote } from "../../lib/portal";
import { Empty, Field, Note } from "../member/ui";
import { boardAdminUrl } from "./board-navigation";
import BoardPostManager, { isBoardComposing } from "./board-post-manager";
import BoardPostForm from "./board-post-form";
import { publicBoardUrl } from "../../lib/public-boards";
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
  const match = board === "medical" && (await importedPosts(DB, board)).find((row) => row.path === path);
  if (!match) withNote(managementUrl("boards"), "missing");
  const statement = form.has("show")
    ? "DELETE FROM hidden_board_posts WHERE path=?"
    : "INSERT OR IGNORE INTO hidden_board_posts(path) VALUES(?)";
  await DB.batch([path, ...(match.aliases || [])].map((key) => DB.prepare(statement).bind(key)));
  withNote(managementUrl("boards", { board, q, p: fields(form, "p") }), "saved");
}

async function findImported(db, board, path) {
  if (!["notices", "insurance", "gallery"].includes(board)) return null;
  const [rows, deleted] = await Promise.all([
    importedPosts(db, board),
    db.prepare("SELECT 1 FROM hidden_board_posts WHERE path=? AND deleted=1").bind(path).first(),
  ]);
  return deleted ? null : rows.find((row) => row.path === path || row.aliases?.includes(path));
}

async function saveImported(board, path, version, publicPage, _previous, form) {
  "use server";
  await requireStaff();
  const { DB, FILES } = await portalEnv();
  const match = await findImported(DB, board, path);
  const title = fields(form, "title");
  const content = fields(form, "blocks");
  if (!match || !title || title.length > 200 || content.length > 750000) {
    return { error: "게시물과 제목을 확인해 주세요." };
  }
  try {
    const { blocks, body } = await prepareBoardContent(FILES, JSON.parse(content), true);
    const result = await DB.prepare(
      `INSERT INTO imported_board_edits(path,aliases,requires_membership,title,body,content_blocks,updated_at)
       SELECT ?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM hidden_board_posts WHERE path=? AND deleted=1)
         AND (? IS NULL OR EXISTS(SELECT 1 FROM imported_board_edits WHERE path=? AND updated_at=?))
       ON CONFLICT(path) DO UPDATE SET title=excluded.title,body=excluded.body,
         content_blocks=excluded.content_blocks,updated_at=excluded.updated_at WHERE imported_board_edits.updated_at=?`
    ).bind(path, JSON.stringify(match.aliases || []), Number(Boolean(match.uid)), title, body,
      JSON.stringify(blocks), timestamp(), path, version, path, version, version).run();
    if (!result.meta.changes) return { error: "다른 변경사항이 저장됐습니다. 최신 게시물을 열어 다시 수정해 주세요." };
  } catch (error) {
    return { error: error instanceof SyntaxError ? "본문 형식을 확인해 주세요." : error.message };
  }
  redirect((publicPage ? publicBoardUrl : boardAdminUrl)(board, { note: "saved" }));
}

async function changeImported(board, path, publicPage, _previous, form) {
  "use server";
  await requireStaff();
  const { DB } = await portalEnv();
  const match = await findImported(DB, board, path);
  const operation = fields(form, "operation");
  if (!match || !["hide", "publish", "delete"].includes(operation)) {
    return { error: "게시물과 작업을 확인해 주세요." };
  }
  const keys = [match.path, ...(match.aliases || [])];
  const statements = operation === "publish"
    ? keys.map((key) => DB.prepare("DELETE FROM hidden_board_posts WHERE path=? AND deleted=0").bind(key))
    : keys.map((key) => DB.prepare(
      "INSERT INTO hidden_board_posts(path,deleted) VALUES(?,?) ON CONFLICT(path) DO UPDATE SET deleted=max(deleted,excluded.deleted)"
    ).bind(key, Number(operation === "delete")));
  if (operation === "delete") statements.push(DB.prepare("DELETE FROM imported_board_edits WHERE path=?").bind(match.path));
  await DB.batch(statements);
  const note = operation === "delete" ? "board-deleted"
    : publicPage ? (operation === "publish" ? "board-published" : "board-hidden") : "saved";
  redirect((publicPage ? publicBoardUrl : boardAdminUrl)(board, { note }));
}

export async function changePublicImportedPost(board, path, operation, previous, form) {
  "use server";
  form.set("operation", operation);
  return changeImported(board, path, true, previous, form);
}

export async function ImportedBoardEditor({ db, board, path, publicPage = false }) {
  const [match, edits, hidden] = await Promise.all([findImported(db, board, path), importedBoardEdits(), hiddenBoardPaths()]);
  const back = (publicPage ? publicBoardUrl : boardAdminUrl)(board);
  if (!match) return <section className="box"><Empty>게시물을 찾을 수 없습니다.</Empty><Link href={back}>목록으로</Link></section>;
  const original = match.uid
    ? legacyPostPage(await db.prepare("SELECT * FROM legacy_board_posts WHERE board=? AND uid=?").bind(board, match.uid).first())
    : match;
  const edit = edits.get(match.path);
  const post = { title: edit?.title || original.title, published: !hidden.has(match.path) };
  const initialBlocks = boardPostBlocks({
    content_blocks: edit?.content_blocks,
    body: original.paragraphs?.join("\n") || (!match.uid && board !== "gallery" ? original.description : ""),
  });
  return <BoardPostForm key={match.path} board={board} name={boards[board].title} imported
    {...{ post, initialBlocks, back }} mediaBaseUrl={boardMediaBase}
    actions={{ save: saveImported.bind(null, board, match.path, edit?.updated_at ?? null, publicPage),
      change: changeImported.bind(null, board, match.path, publicPage) }} />;
}

export default async function BoardManagement({ db, query }) {
  if (query.board === "editor") {
    const id = typeof query.edit === "string" ? query.edit : "";
    const post = id ? await db.prepare("SELECT section FROM articles WHERE id=?").bind(id).first() : null;
    const board = post?.section === "insurance" || (!post && query.section === "insurance") ? "insurance" : "notices";
    redirect(boardAdminUrl(board, id ? { edit: id } : { write: "1" }));
  }
  const board = managedImportedBoard(query.board);
  if (board !== "medical" && typeof query.imported === "string") {
    return <ImportedBoardEditor db={db} board={board} path={query.imported} />;
  }
  const composing = board !== "medical" && isBoardComposing(query);
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 120) : "";
  const [rows, hidden, edits, deleted] = composing ? [[], new Set(), new Map(), { results: [] }] : await Promise.all([
    importedPosts(db, board), hiddenBoardPaths(), importedBoardEdits(),
    db.prepare("SELECT path FROM hidden_board_posts WHERE deleted=1").all(),
  ]);
  const deletedPaths = new Set(deleted.results.map(({ path }) => path));
  const found = rows.filter(({ path }) => !deletedPaths.has(path))
    .map((row) => ({ ...row, title: edits.get(row.path)?.title || row.title }))
    .filter(({ title }) => title.toLowerCase().includes(q.toLowerCase()));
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
            <p className="muted">{row.date} · {hidden.has(row.path) ? "비공개" : "공개"}</p>
          </div>
          {board === "medical" ? <form action={toggleImported}>
            <input type="hidden" name="board" value={board} />
            <input type="hidden" name="path" value={row.path} />
            <input type="hidden" name="q" value={q} />
            <input type="hidden" name="p" value={page} />
            {hidden.has(row.path) && <input type="hidden" name="show" value="1" />}
            <button className="secondary">{hidden.has(row.path) ? "다시 표시" : "숨기기"}</button>
          </form> : <div className="actions"><Link className="secondary" href={boardAdminUrl(board, { imported: row.path })}>편집</Link></div>}
        </li>
      ))}</ul> : <Empty>표시할 게시물이 없습니다.</Empty>}
      {(page > 1 || found.length > page * 25) && <nav className="actions" aria-label="이관 게시물 페이지">
        {page > 1 && <Link href={boardAdminUrl(board, { q, p: page - 1 })}>이전</Link>}
        {found.length > page * 25 && <Link href={boardAdminUrl(board, { q, p: page + 1 })}>다음</Link>}
      </nav>}
    </section>}
  </>;
}
