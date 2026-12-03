"use client";

import { useActionState, useState } from "react";
import { Field } from "../../member/ui";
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

export function UploadHandoutForm({ slug, categories, limit, nextPosition }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function upload(event) {
    event.preventDefault();
    if (pending) return;
    setError("");
    const form = new FormData(event.currentTarget);
    const file = form.get("file");
    if (!file.size || file.size > limit || !file.name.toLowerCase().endsWith(".pdf")) {
      setError("85MB 이하의 PDF 파일을 선택해 주세요.");
      return;
    }
    form.delete("file");
    setPending(true);
    try {
      const response = await fetch(`/api/admin/handouts/${slug}?${new URLSearchParams(form)}`, {
        method: "POST", body: file, headers: { "Content-Type": "application/pdf" },
      });
      const data = await response.json();
      if (response.ok && data.saved) {
        window.location.replace(`/admin/handouts?event=${slug}&notice=uploaded`);
        return;
      }
      setError(data.error || "자료를 올리지 못했습니다. 다시 시도해 주세요.");
    } catch {
      setError("저장 결과를 확인하지 못했습니다. 자료 목록을 확인한 뒤 다시 시도해 주세요.");
    }
    setPending(false);
  }

  return <form className="stack" onSubmit={upload} aria-busy={pending}>
    <Field title="자료 제목" name="title" maxLength={150} placeholder="예: A룸 세션 1" required />
    <div className="pair">
      <Field title="자료 구분"><select name="category">{Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
      <Field title="표시 순서" name="position" type="number" min={0} max={9999} defaultValue={nextPosition} required />
    </div>
    <Field title="자료 안내 (선택)"><textarea name="description" rows={3} maxLength={1500} /></Field>
    <Field title="PDF 파일 (최대 85MB)" name="file" type="file" accept=".pdf,application/pdf" required />
    {error && <p className="handoutError" role="alert">{error}</p>}
    <div className="actions"><button disabled={pending}>{pending ? "PDF 업로드 중…" : "PDF 추가"}</button></div>
  </form>;
}
