"use client";

import { useActionState, useState } from "react";
import { Field } from "../../member/ui";
import { handoutAdminUrl } from "../management-url";
import { createHandoutEvent } from "./actions";

const preventReset = (event) => event.preventDefault();

export function CreateHandoutForm({ seasons, year }) {
  const [state, action, pending] = useActionState(createHandoutEvent, null);
  return <form className="stack" action={action} onReset={preventReset}>
    <Field title="학술대회명" name="title" maxLength={150} required />
    <div className="pair">
      <Field title="연도" name="year" type="number" defaultValue={year} min={2000} max={2099} required />
      <Field title="시즌"><select name="season">{Object.entries(seasons).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
    </div>
    <div className="pair">
      <Field title="개최일" name="date" type="date" />
      <Field title="공개 주소 (선택)" name="slug" placeholder="예: 2027-fall" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxLength={70} />
    </div>
    {state?.error && <p className="handoutError" role="alert">{state.error}</p>}
    <div className="actions"><button disabled={pending}>{pending ? "생성 중…" : "학술대회 자료실 만들기"}</button></div>
  </form>;
}

async function uploadStep(endpoint, query, body, retry = true) {
  const url = `${endpoint}?${new URLSearchParams(query)}`;
  try {
    const response = await fetch(url, { method: "POST", body });
    if (retry && response.status >= 500) return uploadStep(endpoint, query, body, false);
    const data = await response.json();
    if (response.ok) return data;
    throw new Error(data.error || "PDF 전송을 완료하지 못했습니다.");
  } catch (error) {
    if (retry && error instanceof TypeError) return uploadStep(endpoint, query, body, false);
    throw error;
  }
}

export function UploadHandoutForm({ slug, categories, limit, partSize, nextPosition, replacement }) {
  const [pending, setPending] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");

  async function upload(event) {
    event.preventDefault();
    if (pending) return;
    setError("");
    const form = new FormData(event.currentTarget);
    const file = form.get("file");
    if (!file.size || file.size > limit || !file.name.toLowerCase().endsWith(".pdf")) {
      setError("1GB 이하의 PDF 파일을 선택해 주세요.");
      return;
    }
    form.delete("file");
    setPending(true);
    setProgress(0);
    const endpoint = `/api/admin/handouts/${slug}`;
    let session;
    let completing = false;
    try {
      session = await uploadStep(endpoint, { action: "start", size: file.size, replace: replacement?.id || "" }, undefined, false);
      const parts = [];
      for (let offset = 0; offset < file.size; offset += partSize) {
        const end = Math.min(file.size, offset + partSize);
        parts.push(await uploadStep(endpoint, { action: "part", ...session, part: parts.length + 1 }, file.slice(offset, end)));
        setProgress(Math.floor(end / file.size * 100));
      }
      completing = true;
      await uploadStep(endpoint, { action: "complete", ...session }, JSON.stringify({ parts, details: Object.fromEntries(form) }));
      window.location.replace(handoutAdminUrl({ handout: slug, notice: replacement ? "replaced" : "uploaded" }));
      return;
    } catch (failure) {
      if (session && !completing) await uploadStep(endpoint, { action: "abort", ...session }, undefined, false).catch(() => {});
      setError(failure instanceof TypeError ? "연결이 끊겼습니다. 자료 목록을 확인한 뒤 다시 시도해 주세요." : failure.message);
    }
    setPending(false);
  }

  return <form className="stack" onSubmit={upload} aria-busy={pending}>
    {replacement ? <p>교체할 자료 <strong>{replacement.title}</strong></p> : <>
    <Field title="자료 제목" name="title" maxLength={150} placeholder="예: A룸 세션 1" required />
    <div className="pair">
      <Field title="자료 구분"><select name="category">{Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
      <Field title="표시 순서" name="position" type="number" min={0} max={9999} defaultValue={nextPosition} required />
    </div>
    <Field title="자료 안내 (선택)"><textarea name="description" rows={3} maxLength={1500} /></Field>
    </>}
    <Field title="PDF 파일 (최대 1GB)" name="file" type="file" accept=".pdf,application/pdf" required />
    {pending && <div className="handoutUploadProgress">
      <progress max="100" value={progress} aria-label="PDF 업로드 진행률" />
      <span role="status">{progress === 100 ? "파일 저장 중…" : `${progress}%`}</span>
    </div>}
    {error && <p className="handoutError" role="alert">{error}</p>}
    <div className="actions">
      <button disabled={pending}>{pending ? "PDF 업로드 중…" : replacement ? "PDF 교체" : "PDF 추가"}</button>
      {replacement && !pending && <a className="action secondary" href={handoutAdminUrl({ handout: slug }) + "#handout-upload"}>취소</a>}
    </div>
  </form>;
}
