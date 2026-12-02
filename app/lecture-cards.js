"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { FileText, LockKeyhole, Play, X } from "lucide-react";
import { boardPostHref } from "../lib/public-boards";
import Player from "./member/reading/[id]/player";
import "./lecture-cards.css";

function Duration({ seconds }) {
  const format = (value) => String(value).padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return <span className="lectureDuration">{hours ? hours + ":" + format(minutes) : minutes}:{format(seconds % 60)}</span>;
}

export default function LectureCards({ rows, listHref, signedIn, staff }) {
  const dialog = useRef(null);
  const opener = useRef(null);
  const [selected, setSelected] = useState(null);

  function open(event, row) {
    opener.current = event.currentTarget;
    setSelected(row);
    dialog.current.showModal();
  }

  return <>
    <div className="lectureCards">
      {rows.map((row) => {
        const playable = row.fileId || row.youtube;
        const contents = <>
          <span className="lectureThumbnail">
            {row.thumbnail && <img src={row.thumbnail} width="960" height="540" loading="lazy" alt="" />}
            <span className="lectureThumbnailIcon" aria-hidden="true">
              {row.locked ? <LockKeyhole /> : playable ? <Play fill="currentColor" /> : <FileText />}
            </span>
            {row.duration > 0 && <Duration seconds={row.duration} />}
          </span>
          <span className="lectureCardDetails">
            <strong>{row.title}</strong>
            <span className="lectureCardMeta">
              {row.speaker && <span>{row.speaker}</span>}
              {row.date && <time dateTime={row.date}>{row.date.replaceAll("-", ".")}</time>}
              {row.locked && <span>정회원 영상</span>}
              {row.boardHidden && <span>비공개</span>}
            </span>
          </span>
        </>;
        return <article key={row.path}>
          {playable ? <button type="button" className="lectureCard" aria-haspopup="dialog" onClick={(event) => open(event, row)}>
            {contents}</button> : <Link className="lectureCard" href={boardPostHref(row.path, listHref)}>{contents}</Link>}
        </article>;
      })}
    </div>
    <dialog className="lectureDialog" aria-labelledby="lectureDialogTitle" ref={dialog}
      onClose={() => { setSelected(null); opener.current?.focus(); }}
      onClick={(event) => { if (event.target === dialog.current) dialog.current.close(); }}>
      {selected && <div className="lectureDialogContents">
        <header>
          <h2 id="lectureDialogTitle">{selected.title}</h2>
          <button type="button" aria-label="닫기" autoFocus onClick={() => dialog.current.close()}><X size={21} /></button>
        </header>
        {selected.locked ? <div className="lectureDialogAccess">
          <LockKeyhole aria-hidden="true" />
          <p>이 학술대회 영상은 정회원이 재생할 수 있습니다.</p>
          <Link href={signedIn ? "/member?view=dues" : "/member/login?" + new URLSearchParams({ next: listHref })}>
            {signedIn ? "연회비 납부 내역" : "로그인"}
          </Link>
        </div> : <div className="lectureDialogVideo">
          {selected.fileId
            ? <Player id={selected.fileId} position={selected.position} track={signedIn && !selected.boardHidden}
                poster={selected.thumbnail} autoPlay />
            : <iframe title={selected.title} src={"https://www.youtube-nocookie.com/embed/" + selected.youtube + "?autoplay=1"}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />}
        </div>}
        {(staff || selected.youtube) && <div className="lectureDialogFooter">
          <Link href={boardPostHref(selected.path, listHref)}>게시물 보기</Link>
        </div>}
      </div>}
    </dialog>
  </>;
}
