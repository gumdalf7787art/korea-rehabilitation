"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import WritingEditor from "@gumdalf7787art/website-writing-module/editor";
import { noticeTextBlock } from "@gumdalf7787art/website-writing-module/content";
import "@gumdalf7787art/website-writing-module/editor.css";
import { conferenceCategoryLimit, conferenceFields, conferenceMediaBase, defaultConferenceFields, readConferenceSettings } from "../../lib/conference-registration";
import { Field } from "../member/ui";
import { saveEvent } from "./actions";
import { managementUrl } from "./management-url";
import "./event-form.css";

function local(value) {
  return value ? new Date(Date.parse(value) + 9 * 3600000).toISOString().slice(0, 16) : "";
}

async function uploadImage(file) {
  const response = await fetch(conferenceMediaBase, { method: "POST", body: file });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "이미지를 올리지 못했습니다.");
  return result;
}

export default function EventForm({ event = {} }) {
  const settings = readConferenceSettings(event.registration_settings);
  const [info, setInfo] = useState(() => ({
    title: event.title || "", location: event.location || "", capacity: event.capacity ?? "",
    start: local(event.starts_at), end: local(event.ends_at), open: local(event.opens_at), close: local(event.closes_at),
    priority: local(event.priority_opens_at), sms_template: event.sms_template || "",
    members_only: Boolean(event.members_only), publish: Boolean(event.published),
  }));
  const [kind, setKind] = useState(settings?.kind || (event.fee ? "paid" : "free"));
  const [blocks, setBlocks] = useState(() => event.content_blocks
    ? JSON.parse(event.content_blocks)
    : (event.description || "").split(/\n\s*\n/).filter((text) => text.trim()).map((text) => noticeTextBlock(text)));
  const [uploading, setUploading] = useState(false);
  const [result, submit, pending] = useActionState(saveEvent, null);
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

  return (
    <form action={submit} className="stack conferenceEditor">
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
        <label><input {...input("members_only")} type="checkbox" /> 정회원만 신청</label>
      </section>
      <section className="conferenceEditorSection">
        <h3>일정과 사전등록</h3>
        <p className="muted">한국 시간 기준으로 설정합니다. 하루 일정은 같은 날짜를, 여러 날 일정은 각각의 날짜를 선택하세요.</p>
        <div className="pair">
          <Field title="행사 시작" {...input("start")} type="datetime-local" required />
          <Field title="행사 종료" {...input("end")} type="datetime-local" required />
          <Field title="사전등록 시작" {...input("open")} type="datetime-local" required />
          <Field title="사전등록 마감" {...input("close")} type="datetime-local" required />
          <Field title="정회원 우선등록 시작 (선택)" {...input("priority")} type="datetime-local" />
        </div>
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
            <div key={key}>
              <label htmlFor={"conference-field-" + key}>{label}</label>
              <select id={"conference-field-" + key} value={fields[key]}
                onChange={(event) => setFields({ ...fields, [key]: event.target.value })}>
                <option value="off">받지 않음</option>
                <option value="optional">선택 입력</option>
                <option value="required">필수 입력</option>
              </select>
            </div>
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
      {result?.error && <p className="notice" role="alert">{result.error}</p>}
      <div className="actions">
        <Link href={managementUrl("events")}>목록으로</Link>
        <button name="mode" value={event.id ? "edit" : "new"} disabled={uploading || pending}>
          {event.id ? "변경 저장" : "학술대회 등록"}
        </button>
        {event.id && <button name="mode" value="copy" className="secondary" disabled={uploading || pending}>새 행사로 복제</button>}
      </div>
    </form>
  );
}
