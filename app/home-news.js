"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarDays, Camera, Files, Megaphone, Pause, Play } from "lucide-react";
import useHomeRail from "./use-home-rail";

const categories = {
  all: { label: "전체", href: "/news" },
  notices: { label: "공지사항", href: "/news/notices", icon: Megaphone },
  insurance: { label: "보험·청구", href: "/insurance/notices", icon: Files },
  events: { label: "학술대회", href: "/education/calendar", icon: CalendarDays },
  gallery: { label: "포토갤러리", href: "/news/gallery", icon: Camera },
};

function NewsRail({ items, paused }) {
  const { rail, scrollable, move } = useHomeRail();

  useEffect(() => {
    if (paused || !scrollable) return;
    const timer = window.setInterval(() => {
      if (!document.hidden && !rail.current.matches(":hover, :focus-within")) move(1);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [paused, scrollable]);

  return (
    <div className="homeNewsDeck">
      {scrollable && <div className="homeNewsArrows">
        <button type="button" aria-label="이전 소식" onClick={() => move(-1)}><ArrowLeft size={18} /></button>
        <button type="button" aria-label="다음 소식" onClick={() => move(1)}><ArrowRight size={18} /></button>
      </div>}
      <div className="homeNewsRail" ref={rail} aria-label="최근 게시물">
        {items.map(({ title, href, category, image, date }) => {
          const { label, icon: Icon } = categories[category];
          return (
            <Link className="homeNewsCard" href={href} key={href}>
              <div className="homeNewsPhoto" data-category={category}>
                {image ? <img src={image} alt="" loading="lazy" /> : <Icon aria-hidden="true" size={44} strokeWidth={1.25} />}
                <span>{label}</span>
              </div>
              <div className="homeNewsCardText">
                <h3>{title}</h3>
                {date && <time dateTime={date}>{date.replaceAll("-", ".")}</time>}
              </div>
            </Link>
          );
        })}
      </div>
      {!items.length && <p className="homeNewsEmpty">공개된 게시물이 없습니다.</p>}
    </div>
  );
}

export default function HomeNews({ items }) {
  const [category, setCategory] = useState("all");
  const [paused, setPaused] = useState(true);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPaused(motion.matches);
    sync();
    motion.addEventListener("change", sync);
    return () => motion.removeEventListener("change", sync);
  }, []);
  const visible = items.filter((item) => category === "all" || item.category === category).slice(0, 12);
  return (
    <section className="homeNews" aria-labelledby="homeNewsTitle">
      <div className="homeNewsIntro">
        <h2 id="homeNewsTitle"><span>재활의학과 의사회</span><br />최근 소식</h2>
        <div className="homeNewsFilters" role="group" aria-label="소식 카테고리">
          {Object.entries(categories).map(([key, { label }]) => (
            <button key={key} type="button" aria-pressed={key === category} onClick={() => setCategory(key)}>{label}</button>
          ))}
        </div>
        <div className="homeNewsActions">
          <Link href={categories[category].href}>자세히 보기 <ArrowRight size={17} aria-hidden="true" /></Link>
          <button type="button" onClick={() => setPaused(!paused)} aria-label={paused ? "자동 넘김 시작" : "자동 넘김 일시정지"}>
            {paused ? <Play size={17} /> : <Pause size={17} />}
          </button>
        </div>
      </div>
      <NewsRail key={category} items={visible} paused={paused} />
    </section>
  );
}
