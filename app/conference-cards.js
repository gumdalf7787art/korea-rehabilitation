import Link from "next/link";
import { ArrowUpRight, CalendarDays } from "lucide-react";
import { archiveEvents } from "../lib/content";

const conferences = archiveEvents.filter(({ program }) => program)
  .sort((a, b) => b.date.localeCompare(a.date))
  .slice(0, 4);

export default function ConferenceCards() {
  return (
    <ul className="conferenceCards" aria-label="학술대회 목록">
      {conferences.map(({ path, title, date, program }) => (
        <li className="conferenceCard" key={path}>
          <Link href={path}>
            <div className="conferenceCardCover">
              <img src={program.thumbnail} alt="" width="640" height="480" />
              <span className="conferenceCardStatus">마감</span>
            </div>
            <div className="conferenceCardDetails">
              <h2>{title}</h2>
              <p><CalendarDays size={15} aria-hidden="true" />
                <time dateTime={date}>{date.replaceAll("-", ".")}</time>
              </p>
              <span className="conferenceCardAction">프로그램 보기 <ArrowUpRight size={15} aria-hidden="true" /></span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
