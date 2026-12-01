import Link from "next/link";
import { articles, galleryPosts } from "../../lib/content";
import { hiddenBoardPaths } from "../../lib/site-management";
import { getMedicalNews } from "../../lib/medical-news";
import { fields, id, portalEnv, requireStaff, timestamp, withNote } from "../../lib/portal";
import { Empty, Field, Note } from "../member/ui";
import ArticlePanel from "./articles/panel";
import { managementUrl } from "./management-url";
import { saveSiteImage } from "./site-image";

const boards = {
  notices: { title: "공지사항", path: "/news/notices" },
  insurance: { title: "보험", path: "/insurance/notices" },
  gallery: { title: "포토갤러리", path: "/news/gallery" },
  medical: { title: "최근 의료계 뉴스", path: "/member/medical-news" },
};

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

async function saveGallery(form) {
  "use server";
  await requireStaff();
  const { DB } = await portalEnv();
  const key = fields(form, "id");
  const title = fields(form, "title");
  const body = fields(form, "body");
  const back = managementUrl("boards", { board: "gallery", ...(key ? { edit: key } : {}) });
  if (!title || title.length > 180 || body.length > 8000) withNote(back, "invalid");
  const previous = key && await DB.prepare("SELECT image_key,updated_at FROM gallery_posts WHERE id=?").bind(key).first();
  if (key && !previous) withNote(back, "missing");
  if (previous && previous.updated_at !== fields(form, "version")) withNote(back, "stale");
  let image;
  try {
    image = await saveSiteImage(form.get("image"), "gallery");
  } catch {
    withNote(back, "siteImage");
  }
  const imageKey = image || previous?.image_key;
  if (!imageKey) withNote(back, "siteImage");
  const values = [title, body, imageKey, Number(form.has("publish")), timestamp()];
  const result = key
    ? await DB.prepare("UPDATE gallery_posts SET title=?,body=?,image_key=?,published=?,updated_at=? WHERE id=? AND updated_at=?").bind(...values, key, previous.updated_at).run()
    : await DB.prepare("INSERT INTO gallery_posts(title,body,image_key,published,updated_at,id) VALUES(?,?,?,?,?,?)").bind(...values, id()).run();
  withNote(result.meta.changes ? managementUrl("boards", { board: "gallery" }) : back, result.meta.changes ? "saved" : "stale");
}

async function GalleryEditor({ db, query }) {
  const { results } = await db.prepare("SELECT * FROM gallery_posts ORDER BY updated_at DESC").all();
  const post = results.find((row) => row.id === query.edit);
  return (
    <section className="box">
      <h2>{post ? "사진 게시물 수정" : "사진 게시물 등록"}</h2>
      {post && <Link href={managementUrl("boards", { board: "gallery" })}>새 사진 게시물</Link>}
      <form action={saveGallery} className="stack" key={post?.id || "new"}>
        <input type="hidden" name="id" value={post?.id || ""} />
        <input type="hidden" name="version" value={post?.updated_at || ""} />
        <Field title="제목" name="title" defaultValue={post?.title} required maxLength={180} />
        <Field title="본문"><textarea name="body" defaultValue={post?.body} rows={4} maxLength={8000} /></Field>
        <Field title="사진 (PNG·JPG·WebP, 최대 2MB)" name="image" type="file" accept="image/png,image/jpeg,image/webp" required={!post} />
        <label><input type="checkbox" name="publish" defaultChecked={Boolean(post?.published)} /> 홈페이지에 공개</label>
        <div><button>사진 게시물 저장</button></div>
      </form>
      <ul className="rows">{results.map((row) => (
        <li key={row.id}><Link href={managementUrl("boards", { board: "gallery", edit: row.id })}>
          {row.title} · {row.published ? "공개" : "비공개"}
        </Link></li>
      ))}</ul>
    </section>
  );
}

export default async function BoardManagement({ db, query }) {
  const board = typeof query.board === "string" && Object.hasOwn(boards, query.board) ? query.board : "notices";
  const items = [
    ...Object.entries(boards).map(([key, { title }]) => [key, title, managementUrl("boards", { board: key })]),
    ["lecture", "학술동영상", managementUrl("files", { kind: "lecture" })],
    ["files", "자료실", managementUrl("files")],
    ["qa", "Q&A게시판", managementUrl("consult", { board: "qa" })],
    ["consult", "보험상담", managementUrl("consult", { board: "insurance" })],
    ["editor", "공지·보험 글 작성", managementUrl("boards", { board: "editor" })],
  ];
  const q = typeof query.q === "string" ? query.q.slice(0, 120) : "";
  const editing = query.board === "editor";
  const [rows, hidden] = editing ? [[], new Set()] : await Promise.all([importedPosts(db, board), hiddenBoardPaths()]);
  const found = rows.filter(({ title }) => title.toLowerCase().includes(q.toLowerCase()));
  const page = Math.min(Math.max(1, Math.ceil(found.length / 25)), Math.max(1, parseInt(query.p, 10) || 1));
  return (
    <>
      <nav className="sections" aria-label="게시판 관리 분류">
        {items.map(([key, title, href]) => (
          <Link key={key} href={href} aria-current={key === (editing ? "editor" : board) ? "page" : undefined}>{title}</Link>
        ))}
      </nav>
      <Note code={query.note} />
      {editing ? <ArticlePanel searchParams={query} /> : <>
        {board === "gallery" && <GalleryEditor db={db} query={query} />}
        <section className="box">
          <h2>{boards[board].title} {board === "medical" ? "기사 노출 관리" : "이관 게시물"}</h2>
          <form className="stack" action="/member">
            <input type="hidden" name="view" value="manage" />
            <input type="hidden" name="tab" value="boards" />
            <input type="hidden" name="board" value={board} />
            <Field title="제목 검색" name="q" type="search" maxLength={120} defaultValue={q} />
            <div><button>검색</button></div>
          </form>
          {found.length ? <ul className="rows">{found.slice((page - 1) * 25, page * 25).map((row) => (
            <li key={row.path}>
              {hidden.has(row.path) ? <strong>{row.title}</strong> : <Link href={row.path}>{row.title}</Link>}
              <p className="muted">{row.date} · {hidden.has(row.path) ? "숨김" : "표시"}</p>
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
          <nav className="actions" aria-label="게시물 목록 페이지">
            {page > 1 && <Link href={managementUrl("boards", { board, q, p: page - 1 })}>이전</Link>}
            {found.length > page * 25 && <Link href={managementUrl("boards", { board, q, p: page + 1 })}>다음</Link>}
          </nav>
        </section>
      </>}
    </>
  );
}
