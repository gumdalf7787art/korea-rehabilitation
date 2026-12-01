"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import WritingEditor from "@gumdalf7787art/website-writing-module/editor";
import { noticeTextBlock } from "@gumdalf7787art/website-writing-module/content";
import "@gumdalf7787art/website-writing-module/editor.css";
import { conferenceCategoryLimit, conferenceFields, conferenceMediaBase, defaultConferenceFields, readConferenceSettings } from "../../lib/conference-registration";
import { Field } from "../member/ui";
import { managementUrl } from "./management-url";
import ConferenceSchedule from "./conference-schedule";
import "./event-form.css";

function local(value) {
  return value ? new Date(Date.parse(value) + 9 * 3600000).toISOString().slice(0, 16) : "";
}

const fieldModes = [["off", "받지 않음"], ["optional", "선택 입력"], ["required", "필수 입력"]];

async function uploadImage(file) {
  const response = await fetch(conferenceMediaBase, { method: "POST", body: file })
    .catch(() => null);
  const result = await response?.json().catch(() => null);
  if (!response?.ok || !result?.key) {
    throw new Error(result?.error || "이미지를 올리지 못했습니다. 연결 상태를 확인한 뒤 다시 시도해 주세요.");
  }
  return result;
}

export default function EventForm({ event = {} }) {
  const settings = readConferenceSettings(event.registration_settings);
  const [info, setInfo] = useState(() => ({
    title: event.title || "", location: event.location || "", capacity: event.capacity ?? "",
    start: local(event.starts_at), end: local(event.ends_at), open: local(event.opens_at), close: local(event.closes_at),
    sms_template: event.sms_template || "", publish: Boolean(event.published),
  }));
  const [kind, setKind] = useState(settings?.kind || (!event.id || event.fee ? "paid" : "free"));
  const [blocks, setBlocks] = useState(() => event.content_blocks
    ? JSON.parse(event.content_blocks)
    : (event.description || "").split(/\n\s*\n/).filter((text) => text.trim()).map((text) => noticeTextBlock(text)));
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const saving = useRef(false);
  const requestId = useRef(null);
  const [fields, setFields] = useState(settings?.fields || defaultConferenceFields);
  const [rows, setRows] = useState(() => (settings?.categories?.length
    ? settings.categories
    : [{ label: "일반", fee: event.fee || 0 }]).map((row, index) => ({ ...row, key: index })));
  const nextKey = useRef(rows.length);
  const paid = kind === "paid";

  function input(name) {
    const checked = typeof info[name] === "boolean";
    return {
      name,
      ...(checked ? { checked: info[name] } : { value: info[name] }),
      onChange: (event) => {
        const next = checked ? event.target.checked : event.target.value;
        setInfo((previous) => ({ ...previous, [name]: next }));
      },
    };
  }

  function updateRow(key, value) {
    setRows((previous) => previous.map((row) => row.key === key ? { ...row, ...value } : row));
  }

  async function submit(event) {
    event.preventDefault();
    if (uploading || saving.current) return;
    const defaultMode = event.currentTarget.querySelector('button[name="mode"]').value;
    const data = Object.fromEntries(new FormData(event.currentTarget, event.nativeEvent.submitter));
    requestId.current ??= crypto.randomUUID();
    data.request_id = requestId.current;
    data.mode ||= defaultMode;
    saving.current = true;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/admin/conferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(20000),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.saved) {
        setError(result?.error || "저장 응답을 받지 못했습니다. 잠시 후 다시 저장해 주세요.");
        return;
      }
      window.location.assign(managementUrl("events", { note: "saved" }));
    } catch {
      setError("서버와 연결되지 않았습니다. 잠시 후 다시 저장해 주세요.");
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  return (
    <form method="post" action="/api/admin/conferences" onSubmit={submit} className="stack conferenceEditor" aria-busy={pending}>
      <input type="hidden" name="event_id" value={event.id || ""} />
      <input type="hidden" name="version" value={event.updated_at || ""} />
      <input type="hidden" name="blocks" value={JSON.stringify(blocks)} />
      <input type="hidden" name="registration_settings" value={JSON.stringify({
        kind, fields, categories: rows.map(({ label, fee }) => ({ label, fee: paid ? fee : 0 })),
      })} />
      <section className="conferenceEditorSection">
        <h3>학술대회 기본 정보</h3>
        <Field title="학술대회명" {...input("title")} required maxLength={180} />
        <div className="pair">
          <Field title="장소" {...input("location")} required maxLength={180} />
          <Field title="정원" {...input("capacity")} type="number" required min={1} max={100000} />
        </div>
        <fieldset className="conferenceEditorKind">
          <legend>종류</legend>
          <label><input type="radio" name="event_kind" value="paid" checked={paid} onChange={() => setKind("paid")} /> 유료</label>
          <label><input type="radio" name="event_kind" value="free" checked={!paid} onChange={() => setKind("free")} /> 무료</label>
        </fieldset>
      </section>
      <section className="conferenceEditorSection">
        <h3>일정과 사전등록</h3>
        <p className="muted">한국 시간 기준입니다. 하루 일정은 시작과 종료에 같은 날짜를 선택하세요.</p>
        <ConferenceSchedule values={info} onChange={(name, value) => setInfo((previous) => ({ ...previous, [name]: value }))} />
      </section>
      <section className="conferenceEditorSection">
        <h3>학술대회 내용</h3>
        <WritingEditor blocks={blocks} title={info.title} onChange={setBlocks} uploading={uploading} locked={pending}
          setUploading={setUploading} uploadImage={uploadImage} mediaBaseUrl={conferenceMediaBase} />
      </section>
      <section className="conferenceEditorSection">
        <h3>신청자 입력 항목</h3>
        <div className="conferenceFieldSettings">
          {conferenceFields.map(({ key, label }) => (
            <fieldset key={key} className="conferenceFieldSetting">
              <legend>{label}</legend>
              <div className="conferenceFieldModes">
                {fieldModes.map(([mode, title]) => (
                  <label key={mode}>
                    <input type="radio" name={"conference-field-" + key} value={mode} checked={fields[key] === mode}
                      onChange={() => setFields((previous) => ({ ...previous, [key]: mode }))} />
                    {title}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      </section>
      <section className="conferenceEditorSection">
        <h3>등록 구분과 등록비</h3>
        {rows.map((row, index) => (
          <div key={row.key} className="conferenceFeeRow">
            <Field title="등록 구분" aria-label={"등록 구분 " + (index + 1)} value={row.label}
              maxLength={60} required onChange={(event) => updateRow(row.key, { label: event.target.value })} />
            <Field title="등록비 (원)" aria-label={"등록비 " + (index + 1)} type="number" min={0} max={99999999}
              step={1} value={paid ? row.fee : 0} disabled={!paid} required={paid}
              onChange={(event) => updateRow(row.key, { fee: event.target.value })} />
            <button type="button" className="secondary" aria-label={"등록 구분 " + (index + 1) + " 삭제"}
              disabled={rows.length === 1} onClick={() => setRows(rows.filter(({ key }) => key !== row.key))}>삭제</button>
          </div>
        ))}
        <button type="button" className="secondary" disabled={rows.length >= conferenceCategoryLimit}
          onClick={() => setRows([...rows, { key: nextKey.current++, label: "", fee: 0 }])}>등록 구분 추가</button>
      </section>
      <section className="conferenceEditorSection">
        <h3>사전등록 안내 문자</h3>
        <Field title="SMS 문구 (선택)">
          <textarea {...input("sms_template")} rows={4} maxLength={1000} />
        </Field>
        <p className="muted">문자 문구를 행사에 저장합니다. 문자 발송 서비스 연결 후 사용할 수 있습니다.</p>
      </section>
      <label><input {...input("publish")} type="checkbox" /> 학술대회 목록에 공개</label>
      {error && <p className="notice" role="alert">{error}</p>}
      <div className="actions">
        <Link href={managementUrl("events")}>목록으로</Link>
        <button name="mode" value={event.id ? "edit" : "new"} disabled={uploading || pending}>
          {pending ? "저장 중…" : event.id ? "변경 저장" : "학술대회 등록"}
        </button>
        {event.id && <button name="mode" value="copy" className="secondary" disabled={uploading || pending}>새 행사로 복제</button>}
      </div>
    </form>
  );
}
