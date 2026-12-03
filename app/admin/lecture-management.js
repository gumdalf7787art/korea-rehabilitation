import Link from "next/link";
import { lectureConferences, lectureRecords } from "../../lib/lecture-management";
import { lectureConference } from "../../lib/lecture-video";
import { Empty } from "../member/ui";
import { LectureForm, LectureRowActions } from "./lecture-form";
import { managementUrl } from "./management-url";
import "./lecture-management.css";

const path = (params) => managementUrl("files", { kind: "lecture", ...params });

export default async function LectureManagement({ db, query }) {
  const edit = typeof query.video === "string" && query.video.length <= 100 ? query.video : "";
  const back = path();
  if (edit || query.addVideo === "1") {
    const [lecture, conferences] = await Promise.all([
      edit ? db.prepare(lectureRecords + " AND f.id=?").bind(edit).first() : null,
      lectureConferences(db),
    ]);
    if (edit && !lecture) return <section className="box"><Empty>이 영상을 찾을 수 없습니다.</Empty><Link href={back}>목록으로</Link></section>;
    const parsed = lecture && lectureConference(lecture.name);
    const initial = lecture && {
      id: lecture.id, thumbnail: lecture.thumbnail,
      conference: parsed.conference, room: parsed.room, topic: parsed.topic || lecture.topic || lecture.name,
      speaker: lecture.speaker || parsed.speaker,
    };
    return <LectureForm key={edit || "new"} initial={initial} conferences={conferences} back={back} />;
  }
  const page = Math.max(1, Math.min(10000, Number.parseInt(query.vpage, 10) || 1));
  const perPage = 24;
  const { results } = await db.prepare(
    `SELECT lecture.*, (SELECT COUNT(*) FROM lecture_video_views WHERE file_id=lecture.id) AS view_count
     FROM (${lectureRecords}) lecture ORDER BY lecture.created_at DESC,lecture.id LIMIT ? OFFSET ?`,
  )
    .bind(perPage + 1, (page - 1) * perPage).all();
  return <section className="box stack">
    <div className="boardAdminHeading">
      <h2>학술동영상 관리</h2>
      <Link className="action" href={path({ addVideo: "1" })}>학술동영상 등록</Link>
    </div>
    {query.lectureNotice === "saved" && <p role="status">학술동영상을 저장했습니다.</p>}
    {query.lectureNotice === "cleanup" && <p role="status">게시 정보에 반영했습니다. 이전 저장 파일은 정리하지 못했습니다.</p>}
    {results.length ? <ul className="rows boardAdminRows lectureAdminRows">
      {results.slice(0, perPage).map((lecture) => <li key={lecture.id}>
        <div className="lectureAdminItem">
          <img className="lectureAdminThumb" src={lecture.thumbnail} alt="" loading="lazy" />
          <div><strong>{lecture.name}</strong><p className="muted">
            {lecture.hidden ? "비공개" : "목록 공개 · 정회원 재생"} · 조회수 {Number(lecture.view_count).toLocaleString("ko-KR")}회
          </p></div>
        </div>
        <LectureRowActions lecture={{ id: lecture.id, name: lecture.name, hidden: Boolean(lecture.hidden) }}
          edit={path({ video: lecture.id })} back={back} />
      </li>)}
    </ul> : <Empty>등록한 학술동영상이 없습니다.</Empty>}
    {(page > 1 || results.length > perPage) && <nav className="actions" aria-label="학술동영상 관리 목록">
      {page > 1 && <Link href={path({ vpage: page - 1 })}>이전</Link>}
      <span>{page}페이지</span>
      {results.length > perPage && <Link href={path({ vpage: page + 1 })}>다음</Link>}
    </nav>}
  </section>;
}
