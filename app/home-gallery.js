"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, ChevronRight } from "lucide-react";
import useHomeRail from "./use-home-rail";

export default function HomeGallery({ photos }) {
  const { rail, scrollable, move } = useHomeRail();

  return (
    <section className="homeSection homeGallery" aria-labelledby="homeGalleryTitle">
      <div className="sectionTitle">
        <h2 id="homeGalleryTitle">포토갤러리</h2>
        <Link href="/news/gallery">사진 전체 보기 <ChevronRight size={15} aria-hidden="true" /></Link>
      </div>
      {scrollable && <div className="homeNewsArrows homeGalleryControls">
        <button type="button" aria-label="이전 사진" onClick={() => move(-1)}><ArrowLeft size={18} /></button>
        <button type="button" aria-label="다음 사진" onClick={() => move(1)}><ArrowRight size={18} /></button>
      </div>}
      <div className="homeNewsRail homeGalleryRail" ref={rail}>
        {photos.map(({ path, title, cover }) => (
          <Link href={path} key={path} className="homeGalleryCard">
            <img src={cover} alt="" width="640" height="400" loading="lazy" />
            <span>{title}</span>
          </Link>
        ))}
      </div>
      {!photos.length && <p>공개된 사진이 없습니다.</p>}
    </section>
  );
}
