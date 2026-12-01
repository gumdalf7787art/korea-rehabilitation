"use client";

import { useEffect, useRef, useState } from "react";

const dismissUntilKey = "kpa.popupDismissedUntil";
const dismissVersionKey = "kpa.dismissedPopups";
const oneDay = 24 * 60 * 60 * 1000;

export default function HomeBanners({ banners }) {
  const notices = banners.filter(({ kind }) => kind === "notice");
  const popups = banners.filter(({ kind, body, image, link }) => kind === "popup" && (image || body || link));
  const [current, setCurrent] = useState(0);
  const dialog = useRef(null);
  const index = current % popups.length || 0;
  const popup = popups[index];
  const popupVersion = popups.map(({ id, updated_at }) => id + updated_at).join("|");

  useEffect(() => {
    const modal = dialog.current;
    if (!modal || !popupVersion) return;
    try {
      if (Number(localStorage.getItem(dismissUntilKey)) > Date.now()) return;
    } catch {}
    try {
      if (sessionStorage.getItem(dismissVersionKey) === popupVersion) return;
    } catch {}
    if (!modal.open) modal.show();
    return () => { if (modal.open) modal.close(); };
  }, [popupVersion]);

  function dismiss() {
    try {
      sessionStorage.setItem(dismissVersionKey, popupVersion);
    } catch {}
  }

  function dismissForDay() {
    try {
      localStorage.setItem(dismissUntilKey, String(Date.now() + oneDay));
    } catch {
      dismiss();
    }
    dialog.current?.close();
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
        <dialog className="homePopupBanner" ref={dialog} aria-label="홈페이지 안내"
          onCancel={dismiss}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              dismiss();
              event.currentTarget.close();
            }
          }}>
          {popup.image ? (
            popup.link ? <a className="homePopupImageLink" href={popup.link}>
              <img src={popup.image} alt={popup.body || "안내 배너 자세히 보기"} />
            </a> : <img src={popup.image} alt={popup.body || "안내 배너"} />
          ) : (
            <div className="homePopupCopy">
              {popup.body && <p>{popup.body}</p>}
              {popup.link && <a href={popup.link}>자세히 보기</a>}
            </div>
          )}
          <div className="homePopupActions">
            {popups.length > 1 && <div className="homePopupPager">
              <button type="button" onClick={() => setCurrent((index + popups.length - 1) % popups.length)}>이전</button>
              <span aria-live="polite">{index + 1} / {popups.length}</span>
              <button type="button" onClick={() => setCurrent((index + 1) % popups.length)}>다음</button>
            </div>}
            <div className="homePopupDismiss">
              <button type="button" onClick={dismissForDay}>24시간 동안 보지 않기</button>
              <form method="dialog"><button onClick={dismiss}>닫기</button></form>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}
