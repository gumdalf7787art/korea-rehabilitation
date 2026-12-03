import Link from "next/link";
import { ArrowRight, FileText } from "lucide-react";
import { listHandoutEvents, handoutSeasons } from "../../../lib/conference-handouts";
import { portalEnv } from "../../../lib/portal";
import { conferenceHandoutsPage as page } from "../../../lib/site";
import { Empty, Frame } from "../../member/ui";
import "../../member/portal.css";
import "./handouts.css";

export const metadata = { title: page.title };

export default async function HandoutsPage() {
  const { DB } = await portalEnv();
  const events = await listHandoutEvents(DB);
  const years = Map.groupBy(events, (event) => event.year);
  return <Frame title={page.title} description="학술대회별 통합 자료와 세션별 강의안을 PDF로 내려받을 수 있습니다." className="handoutPage">
    {!years.size && <Empty>공개된 학술대회 강의안이 없습니다.</Empty>}
    {[...years].map(([year, rooms]) => <section key={year} className="handoutYear" aria-label={`${year}년 학술대회`}>
      <h2>{year}년</h2>
      <div className="handoutGrid">{rooms.map((event) => <Link className="handoutEventCard" key={event.slug} href={`${page.path}/${event.slug}`}>
        <FileText aria-hidden="true" size={28} /><span className="handoutTag">{handoutSeasons[event.season]}</span>
        <strong>{event.title}</strong>
        <span className="muted">{event.event_date?.replaceAll("-", ". ")} {event.event_date && " · "}PDF {event.file_count}개</span>
        <span className="handoutCardLink">강의안 보기 <ArrowRight size={16} aria-hidden="true" /></span>
      </Link>)}</div>
    </section>)}
  </Frame>;
}
