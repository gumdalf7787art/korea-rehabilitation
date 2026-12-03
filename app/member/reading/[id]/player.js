"use client";
import { useRef } from "react";
import { recordLectureView, rememberPosition } from "../../actions";

export default function Player({ id, position, track, trackView = false, poster, autoPlay = false }) {
  const last = useRef(-1),
    pending = useRef(false);
  const playback = useRef(null);
  const recorded = useRef(false);
  function countPlayback() {
    if (!trackView || recorded.current) return;
    playback.current ||= crypto.randomUUID();
    recorded.current = true;
    void recordLectureView(id, playback.current).catch(() => { recorded.current = false; });
  }
  const save = async (seconds, force = false) => {
    const value = Math.floor(seconds);
    if (
      !track ||
      pending.current ||
      !Number.isFinite(value) ||
      value < 0 ||
      value === last.current ||
      (!force && Math.abs(value - last.current) < 20)
    )
      return;
    pending.current = true;
    try {
      await rememberPosition(id, value);
      last.current = value;
    } finally {
      pending.current = false;
    }
  };
  return (
    <video
      controls
      playsInline
      poster={poster || undefined}
      autoPlay={autoPlay}
      preload="metadata"
      style={{ width: "100%", borderRadius: 12, background: "var(--brand-deep)" }}
      src={"/api/files/" + id}
      onPlaying={countPlayback}
      onLoadedMetadata={(e) => {
        if (position > 0 && e.currentTarget.duration > position + 3)
          e.currentTarget.currentTime = position;
      }}
      onTimeUpdate={(e) => {
        void save(e.currentTarget.currentTime);
      }}
      onPause={(e) => {
        if (!e.currentTarget.ended)
          void save(e.currentTarget.currentTime, true);
      }}
      onEnded={() => {
        void save(0, true);
      }}
    />
  );
}
