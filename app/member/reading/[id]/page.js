import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import {
  currentMember,
  portalEnv,
  dateKR,
} from "../../../../lib/portal";
import { canOpenFile } from "../../../../lib/lecture-access";
import { Field, Frame, Note } from "../../ui";
import { saveFile } from "../../actions";
import { editPublicFile } from "../../../admin/public-file-actions";
import { BoardPostFooter } from "../../../board-admin-tools";
import Player from "./player";
import { managementUrl } from "../../../admin/management-url";
export default async function Reading({ params, searchParams }) {
  const { id } = await params,
    m = await currentMember(),
    { DB } = await portalEnv(),
    query = await searchParams;
  const staff = m?.role === "staff";
  const f = await DB.prepare(
    `SELECT f.*,card.thumbnail,card.file_id IS NOT NULL AS conferenceReplay
    FROM files f LEFT JOIN lecture_video_cards card ON card.file_id=f.id WHERE f.id=?`,
  )
    .bind(id)
    .first();
  if (!f || !canOpenFile(f, m)) notFound();
  const path = "/member/reading/" + id;
  if (staff && query.edit === "1") {
    if (f.conferenceReplay) redirect(managementUrl("files", { kind: "lecture", video: id }));
    return <Frame title="자료 수정">
      <Note code={query.note} />
      <form className="box stack" action={editPublicFile.bind(null, id)}>
        <Field title="자료명" name="name" required maxLength={180} defaultValue={f.name} />
        <div className="pair">
          <Field title="주제" name="topic" maxLength={120} defaultValue={f.topic} />
          <Field title="연자" name="speaker" maxLength={120} defaultValue={f.speaker} />
        </div>
        <Field title="설명"><textarea name="description" rows={5} maxLength={2000} defaultValue={f.description} /></Field>
        <Field title="열람 대상"><select name="access" defaultValue={f.access}>
          <option value="public">전체 공개</option><option value="member">정회원 전용</option>
        </select></Field>
        <div className="actions"><button>자료 저장</button><Link href={path}>취소</Link></div>
      </form>
    </Frame>;
  }
  const [saved, position] = m
    ? await Promise.all([
        DB.prepare(
          "SELECT 1 AS saved FROM saved_files WHERE member_id=? AND file_id=?",
        )
          .bind(m.id, id)
          .first(),
        DB.prepare(
          "SELECT seconds FROM watch_progress WHERE member_id=? AND file_id=?",
        )
          .bind(m.id, id)
          .first(),
      ])
    : [null, null];
  return (
    <Frame
      title={f.name}
      description={[f.topic, f.speaker, dateKR(f.created_at)]
        .filter(Boolean)
        .join(" · ")}
    >
      {staff && <Note code={query.note} />}
      <section className="box">
        {f.mime.startsWith("video/") && (
          <Player
            key={id}
            id={id}
            position={position?.seconds || 0}
            track={Boolean(m) && !f.hidden}
            trackView={f.conferenceReplay && Boolean(m?.dues_paid_this_year) && !staff && !f.hidden}
            poster={f.thumbnail}
          />
        )}
        <p className="body">{f.description}</p>
        <div className="actions">
          <a className="action" href={"/api/files/" + id}>
            원본 열기
          </a>
          {m && !f.hidden ? (
            <form action={saveFile}>
              <input type="hidden" name="file" value={id} />
              <input
                type="hidden"
                name="mode"
                value={saved ? "remove" : "save"}
              />
              <button className="secondary">
                {saved ? "저장 해제" : "내 자료로 저장"}
              </button>
            </form>
          ) : !m && (
            <Link
              href={
                "/member/login?next=" +
                encodeURIComponent("/member/reading/" + id)
              }
            >
              로그인하고 저장
            </Link>
          )}
        </div>
      </section>
      <BoardPostFooter post={{ path, title: f.name, boardHidden: Boolean(f.hidden) }}
        list={query.list} staff={staff} fileBoard={["insurance", "lecture"].includes(f.kind) ? f.kind : "files"} />
    </Frame>
  );
}
