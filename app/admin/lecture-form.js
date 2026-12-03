"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { lectureMaxSize, lecturePartSize } from "../../lib/lecture-video";
import { Field } from "../member/ui";
import { changeLecture, saveLecture } from "./lecture-actions";

async function videoDuration(file) {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  try {
    const duration = await new Promise((resolve, reject) => {
      video.preload = "metadata";
      video.onloadedmetadata = () => resolve(Math.max(1, Math.round(video.duration)));
      video.onerror = () => reject(new Error("브라우저에서 MP4를 열 수 없습니다. 영상 파일을 확인해 주세요."));
      video.src = url;
    });
    if (!Number.isFinite(duration)) throw new Error("영상 재생시간을 읽을 수 없습니다.");
    return duration;
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

async function media(action, params, body, attempts = 1) {
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const response = await fetch("/api/admin/lecture-media?" + new URLSearchParams({ action, ...params }), { method: "POST", body });
      const result = await response.json().catch(() => ({}));
      if (response.ok) return result;
      if (response.status < 500 || attempt + 1 === attempts) {
        return Promise.reject(new Error(result.error || "영상 전송에 실패했습니다."));
      }
    } catch (error) {
      if (attempt + 1 === attempts) throw error;
    }
  }
}

async function uploadVideo(file, setProgress) {
  if (!/\.mp4$/i.test(file.name) || file.size > lectureMaxSize) throw new Error("4GB 이하의 MP4 영상을 선택해 주세요.");
  const duration = await videoDuration(file);
  const upload = await media("start", { size: file.size, duration });
  const parts = [];
  let sent = 0;
  try {
    const count = Math.ceil(file.size / lecturePartSize);
    for (let start = 0; start < count; start += 3) {
      const outcomes = await Promise.allSettled(Array.from({ length: Math.min(3, count - start) }, async (_, index) => {
        const number = start + index;
        const blob = file.slice(number * lecturePartSize, (number + 1) * lecturePartSize);
        const result = await media("part", { ...upload, part: number + 1 }, blob, 3);
        sent += blob.size;
        setProgress(Math.round(sent / file.size * 100));
        return result;
      }));
      for (const result of outcomes) {
        if (result.status === "rejected") throw result.reason;
        parts.push(result.value);
      }
    }
    await media("complete", upload, JSON.stringify(parts), 3);
    return upload.token;
  } catch (error) {
    await media("abort", upload).catch(() => {});
    throw error;
  }
}

export function LectureForm({ initial, conferences, back }) {
  const router = useRouter();
  const busy = useRef(false);
  const uploaded = useRef(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(null);
  async function submit(event) {
    event.preventDefault();
    if (busy.current) return;
    const form = new FormData(event.currentTarget);
    const video = form.get("video");
    form.delete("video");
    const thumbnail = form.get("thumbnail");
    if (thumbnail?.size > 2 * 1024 * 1024) {
      setError("썸네일은 2MB 이하로 올려 주세요.");
      return;
    }
    busy.current = true;
    setPending(true);
    setError("");
    setProgress(null);
    try {
      if (video?.size) {
        uploaded.current ||= await uploadVideo(video, setProgress);
        form.set("videoToken", uploaded.current);
      }
      const result = await saveLecture(initial?.id || null, form);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push(back + (result.cleanupPending ? "&lectureNotice=cleanup" : "&lectureNotice=saved"));
      router.refresh();
    } catch (reason) {
      setError(reason.message || "저장하지 못했습니다. 다시 시도해 주세요.");
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return <section className="box stack">
    <h2>{initial ? "학술동영상 수정" : "학술동영상 등록"}</h2>
    <form className="stack" onSubmit={submit} aria-busy={pending}>
      <fieldset disabled={pending} className="lectureAdminFields stack">
        <div className="pair">
          <Field title="학술대회"><select name="conference" required defaultValue={initial?.conference || ""}>
            <option value="">학술대회 선택</option>
            {conferences.map((name) => <option key={name}>{name}</option>)}
          </select></Field>
          <Field title="강의실"><select name="room" required defaultValue={initial?.room || ""}>
            <option value="">강의실 선택</option><option value="A">A룸</option><option value="B">B룸</option>
          </select></Field>
        </div>
        <div className="pair">
          <Field title="강의 제목" name="topic" required maxLength={180} defaultValue={initial?.topic} />
          <Field title="강사명" name="speaker" required maxLength={80} defaultValue={initial?.speaker} />
        </div>
        {initial?.thumbnail && <img className="lectureAdminThumb" src={initial.thumbnail} alt="현재 썸네일" />}
        <Field title={initial ? "새 썸네일 (선택)" : "썸네일"} name="thumbnail" type="file" required={!initial} accept="image/jpeg,image/png,image/webp" />
        <Field title={initial ? "새 MP4 영상 (선택)" : "MP4 영상"} name="video" type="file" required={!initial}
          accept="video/mp4,.mp4" onChange={() => { uploaded.current = null; }} />
        <p className="muted">MP4 최대 4GB · 썸네일 JPG, PNG, WebP 최대 2MB</p>
        <div className="actions"><button>{initial ? "변경사항 저장" : "영상 등록"}</button><Link href={back}>목록으로</Link></div>
      </fieldset>
      {pending && <div role="status" className="stack">
        <span>{progress === null ? "저장 준비 중…" : progress < 100 ? `영상 업로드 중 · ${progress}%` : "영상 등록을 마무리하는 중…"}</span>
        {progress !== null && <progress max={100} value={progress} aria-label="영상 업로드 진행률" />}
      </div>}
      {error && <p role="alert" className="lectureAdminError">{error}</p>}
    </form>
  </section>;
}

export function LectureRowActions({ lecture, edit, back }) {
  const router = useRouter();
  const dialog = useRef(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function change(operation) {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const result = await changeLecture(lecture.id, operation);
      if (!result.ok) { setError(result.error); return; }
      dialog.current?.close();
      if (result.cleanupPending) router.replace(back + "&lectureNotice=cleanup");
      router.refresh();
    } catch {
      setError("변경에 실패했습니다. 다시 시도해 주세요.");
    } finally {
      setPending(false);
    }
  }
  return <>
    <div className="actions lectureAdminRowActions">
      <Link className="action secondary" href={edit}>수정</Link>
      <button className="secondary" disabled={pending} onClick={() => change(lecture.hidden ? "publish" : "hide")}>
        {lecture.hidden ? "다시 공개" : "비공개"}
      </button>
      <button className="secondary lectureAdminError" disabled={pending} onClick={() => dialog.current.showModal()}>삭제</button>
    </div>
    <dialog ref={dialog} className="lectureAdminConfirm">
      <h3>학술동영상 삭제</h3>
      <p>‘{lecture.name}’ 영상과 등록 정보를 삭제하시겠습니까?</p>
      <div className="actions">
        <button className="secondary" disabled={pending} onClick={() => dialog.current.close()}>취소</button>
        <button disabled={pending} onClick={() => change("delete")}>{pending ? "삭제 중…" : "삭제 확인"}</button>
      </div>
      {error && <p role="alert" className="lectureAdminError">{error}</p>}
    </dialog>
    {error && !dialog.current?.open && <p role="alert" className="lectureAdminError">{error}</p>}
  </>;
}
