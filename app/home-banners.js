"use client";

import { useEffect, useRef, useState } from "react";

export default function HomeBanners({ banners }) {
  const notices = banners.filter(({ kind }) => kind === "notice");
  const popups = banners.filter(({ kind }) => kind === "popup");
  const [current, setCurrent] = useState(0);
  const dialog = useRef(null);
  const popup = popups[current];
  const popupVersion = popups.map(({ id, updated_at }) => id + updated_at).join("|");

  useEffect(() => {
    const modal = dialog.current;
    if (!modal || !popupVersion) return;
    try {
      if (sessionStorage.getItem("kpa.dismissedPopups") === popupVersion) return;
    } catch {}
    if (!modal.open) modal.showModal();
    return () => { if (modal.open) modal.close(); };
  }, [popupVersion]);

  function dismiss() {
    try {
      sessionStorage.setItem("kpa.dismissedPopups", popupVersion);
    } catch {}
  }

  return (
    <>
      {notices.length > 0 && (
        <section className="homeNoticeBanners" aria-label="홈페이지 알림">
          {notices.map((notice) => (
            <div key={notice.id} className="homeNoticeBanner">
              <strong>{notice.title}</strong>
              {notice.body && <span>{notice.body}</span>}
              {notice.link && <a href={notice.link} aria-label={notice.title + " 자세히 보기"}>자세히 보기</a>}
            </div>
          ))}
        </section>
      )}
      {popup && (
        <dialog className="homePopupBanner" ref={dialog} aria-labelledby="homePopupTitle"
          onCancel={dismiss}>
          <h2 id="homePopupTitle">{popup.title}</h2>
          {popup.image && <img src={popup.image} alt="" />}
          {popup.body && <p>{popup.body}</p>}
          {popup.link && <a href={popup.link}>자세히 보기</a>}
          <div className="homePopupActions">
            {popups.length > 1 && <>
              <button type="button" onClick={() => setCurrent((index) => (index + popups.length - 1) % popups.length)}>이전</button>
              <span aria-live="polite">{current + 1} / {popups.length}</span>
              <button type="button" onClick={() => setCurrent((index) => (index + 1) % popups.length)}>다음</button>
            </>}
            <form method="dialog"><button onClick={dismiss}>닫기</button></form>
          </div>
        </dialog>
      )}
    </>
  );
}
