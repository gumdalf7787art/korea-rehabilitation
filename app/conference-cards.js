import Link from "next/link";
import { ArrowUpRight, CalendarDays, FileText } from "lucide-react";
import { archiveEvents } from "../lib/content";

const conferences = [...archiveEvents].sort((a, b) =>
  (b.date || b.postedDate).localeCompare(a.date || a.postedDate));

export default function ConferenceCards({ published = [] }) {
  const entries = [...published, ...conferences].sort((a, b) => (b.date || b.postedDate).localeCompare(a.date || a.postedDate));
  return (
    <ul className="conferenceCards" aria-label="학술대회 목록">
      {entries.map(({ path, title, date, postedDate, thumbnail, program, archiveBody, attachments, group }) => (
        <li className="conferenceCard" key={path}>
          <Link href={path}>
            <div className="conferenceCardCover">
              {thumbnail ? <img src={thumbnail} alt="" loading="lazy" width="640" height="480" />
                : <FileText className="conferenceCardPlaceholder" size={48} strokeWidth={1.25} aria-hidden="true" />}
              <span className="conferenceCardStatus">{path.startsWith("/education/event/") ? group : "마감"}</span>
            </div>
            <div className="conferenceCardDetails">
              <h2>{title}</h2>
              <p><CalendarDays size={15} aria-hidden="true" />
                {!date && "게시 "}
                <time dateTime={date || postedDate}>{(date || postedDate).replaceAll("-", ".")}</time>
              </p>
              <span className="conferenceCardAction">
                {program ? "프로그램 보기" : archiveBody || attachments?.length ? "자료 보기" : "행사 보기"}
                <ArrowUpRight size={15} aria-hidden="true" />
              </span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
