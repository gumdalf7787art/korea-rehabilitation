import { notFound } from "next/navigation";
import Link from "next/link";
import BoardList from "../../../board-list";
import { BoardPublicNote, BoardWriteButton, PublicBoardEditor } from "../../../board-admin-tools";
import { currentMember, requireMember } from "../../../../lib/portal";
import { listCommunityBoardPosts } from "../../../../lib/board-posts";
import { publicBoardNames, publicBoardUrl } from "../../../../lib/public-boards";
import LegalIntroduction from "../legal-introduction";
import "../legal-reply.css";
import "../../../[...slug]/content.css";

const boardKey = (route) => route === "insurance" ? "consult" : route;

export async function generateMetadata({ params }) {
  const { board } = await params;
  return { title: publicBoardNames[boardKey(board)] };
}

export default async function MemberBoard({ params, searchParams }) {
  const [{ board: route }, query, member] = await Promise.all([params, searchParams, currentMember()]);
  if (!["qa", "insurance"].includes(route)) notFound();
  const board = boardKey(route);
  const path = publicBoardUrl(board);
  const staff = member?.role === "staff";
  if (query.write === "1" && !member) await requireMember(path);
  const composing = (member && query.write === "1") || (staff && typeof query.edit === "string");
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const rows = composing ? [] : await listCommunityBoardPosts(board, q, Boolean(staff));
  return <main className="contentPage">
    <div className="contentFrame">
      <header className="contentTitle"><h1>{publicBoardNames[board]}</h1></header>
      <div className="contentBody">
        {composing ? <PublicBoardEditor board={board} query={{ write: query.write, edit: staff ? query.edit : undefined }} /> : <>
          {board === "consult" && <LegalIntroduction />}
          {member && <BoardPublicNote code={query.note} />}
          {member && <BoardWriteButton board={board} />}
          <BoardList path={path} rows={rows} q={q} type={query.type} titleOnly={board === "consult"} page={Math.max(1, parseInt(query.p, 10) || 1)} />
          {member && <div className="contentActions"><Link href="/member/consult">내 비공개 문의</Link></div>}
        </>}
      </div>
    </div>
  </main>;
}
