"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

const cards = [
  {
    title: "공지사항",
    href: "/news/notices",
    scene: "notices",
    description: "의사회의 주요 공지와 회원 안내를 확인하세요.",
  },
  {
    title: "보험 이슈",
    href: "/insurance/notices",
    scene: "insurance",
    description: "보험 고시와 심사 기준, 청구 관련 변경 사항을 확인하세요.",
  },
  {
    title: "강의 다시보기",
    href: "/education/library",
    image: "/media/clinical-workshop.webp",
    description: "지난 학술대회 강의 영상과 발표 자료를 찾아보세요.",
  },
  {
    title: "법률상담",
    href: "/support/consultation",
    scene: "legal",
    description: "진료와 개원 중 생긴 법률 문제의 상담 절차를 확인하세요.",
  },
  {
    title: "정회원 혜택",
    href: "/support/membership",
    scene: "membership",
    description: "정회원 가입과 연회비 안내, 이용할 수 있는 혜택을 확인하세요.",
  },
];

export default function HomeMenu() {
  const menu = useRef(null);

  useEffect(() => {
    if (!window.IntersectionObserver) return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        entry.target.classList.toggle("inView", entry.isIntersecting);
      }
    });
    for (const card of menu.current.children) observer.observe(card);
    return () => observer.disconnect();
  }, []);

  return (
    <section className="homeMenuSection" aria-labelledby="homeMenuTitle">
      <h2 id="homeMenuTitle">
        주요 메뉴 <span>바로가기</span>
      </h2>
      <nav ref={menu} className="homeMenu" aria-labelledby="homeMenuTitle">
        {cards.map(({ title, href, image, scene, description }) => (
          <Link key={href} href={href} className="menuCard" aria-label={title}>
            <span className="menuCardPhoto" data-scene={scene} aria-hidden="true">
              {image && <img src={image} alt="" loading="lazy" />}
            </span>
            <span className="menuCardContent">
              <strong>{title}</strong>
              <span className="menuCardDescription">{description}</span>
              <span className="menuCardAction" aria-hidden="true">
                자세히 보기 <ArrowUpRight size={16} />
              </span>
            </span>
          </Link>
        ))}
      </nav>
    </section>
  );
}
