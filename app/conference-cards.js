import Link from "next/link";
import { ArrowUpRight, CalendarDays, FileText } from "lucide-react";
import { archiveEvents } from "../lib/content";

const conferences = [...archiveEvents].sort((a, b) =>
  (b.date || b.postedDate).localeCompare(a.date || a.postedDate));

export default function ConferenceCards() {
  return (
    <ul className="conferenceCards" aria-label="학술대회 목록">
      {conferences.map(({ path, title, date, postedDate, thumbnail, program, archiveBody, attachments }) => (
        <li className="conferenceCard" key={path}>
          <Link href={path}>
            <div className="conferenceCardCover">
              {thumbnail ? <img src={thumbnail} alt="" loading="lazy" width="640" height="480" />
                : <FileText className="conferenceCardPlaceholder" size={48} strokeWidth={1.25} aria-hidden="true" />}
              <span className="conferenceCardStatus">마감</span>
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
