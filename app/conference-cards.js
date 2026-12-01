import { CalendarDays } from "lucide-react";

const conferences = [
  { title: "2027년 춘계학술대회", active: true },
  {
    title: "2026년 춘계학술대회",
    date: "2026-02-22",
    image: "/media/clinical-workshop.webp",
  },
  {
    title: "2025년 추계학술대회",
    date: "2025-09-14",
    image: "/media/conference-autumn.webp",
  },
  {
    title: "2025년 춘계학술대회",
    date: "2025-02-09",
    image: "/media/conference-spring.webp",
  },
];

export default function ConferenceCards() {
  return (
    <ul className="conferenceCards" aria-label="학술대회 목록">
      {conferences.map(({ title, active, date, image }) => (
        <li className="conferenceCard" data-active={Boolean(active)} key={title}>
          <div className="conferenceCardCover">
            {image && <img src={image} alt="" />}
            <span className="conferenceCardStatus">{active ? "진행중" : "마감"}</span>
          </div>
          <div className="conferenceCardDetails">
            <h2>{title}</h2>
            <p><CalendarDays size={15} aria-hidden="true" />
              {date ? <time dateTime={date}>{date.replaceAll("-", ".")}</time> : "일정 추후 안내"}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
