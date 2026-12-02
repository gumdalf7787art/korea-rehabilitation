import {
  currentMember,
  portalEnv,
  qualified,

} from "../../../lib/portal";
import Link from "next/link";
import BoardList from "../../board-list";
import { BoardPublicNote, BoardWriteButton, isPublicBoardEditing, PublicBoardEditor, PublicBoardPostTools } from "../../board-admin-tools";
import { Frame } from "../ui";
import { listResourceBoardPosts } from "../../../lib/board-posts";
export const metadata = { title: "자료 찾기" };
export default async function Documents({ searchParams }) {
  const q = await searchParams,
    member = await currentMember(),
    { DB } = await portalEnv();
  const staff = member?.role === "staff";
  if (staff && isPublicBoardEditing(q)) {
    return <Frame title="자료실"><PublicBoardEditor board="files" query={q} /></Frame>;
  }
  const term = String(q.q ?? "")
      .trim()
      .slice(0, 100),
    event = String(q.event ?? "").slice(0, 80);
  const [files, posts] = await Promise.all([DB.prepare(
    "SELECT id,name,created_at,hidden FROM files WHERE (hidden=0 OR ?=1) AND (access='public' OR ?=1) AND (?='' OR event_id=?) AND instr(lower(name||' '||topic||' '||speaker||' '||description),lower(?))>0 ORDER BY created_at DESC",
  )
    .bind(Number(staff), Number(qualified(member)), event, event, term)
    .all(), event ? [] : listResourceBoardPosts("files", term, staff)]);
  const rows = [...files.results.map(f => ({path: "/member/reading/"+f.id, title: f.name, date: f.created_at.slice(0,10), boardHidden: Boolean(f.hidden)})), ...posts]
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <Frame
      title="자료실"
      description="강의명, 연자, 주제로 검색하세요. 정회원으로 로그인하면 회원 자료도 열 수 있습니다."
    >
      {!member && (
        <Link href="/member/login?next=/member/documents">회원 로그인</Link>
      )}
      {staff && <><BoardPublicNote code={q.note} /><BoardWriteButton board="files" /></>}
      <BoardList path="/member/documents" q={term} event={event} type={q.type}
        page={Math.max(1, parseInt(q.p,10)||1)}
        actions={staff ? (post) => <PublicBoardPostTools post={post} /> : undefined}
        rows={rows} />
    </Frame>
  );
}
