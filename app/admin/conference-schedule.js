"use client";

import { CalendarDays, Check, ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";

const groups = [
  { label: "행사 일정", start: "start", end: "end", names: ["행사 시작", "행사 종료"] },
  { label: "사전등록 기간 (선택)", start: "open", end: "close", names: ["사전등록 시작", "사전등록 마감"], optional: true },
];
const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
const daysByKey = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
const koreaToday = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" });
const koreanDay = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "UTC", year: "numeric", month: "long", day: "numeric", weekday: "short",
});
const asDate = (date) => new Date(date + "T00:00:00Z");
const asDay = (date) => date.toISOString().slice(0, 10);
const dateLabel = (day) => koreanDay.format(asDate(day));
const pad = (number) => String(number).padStart(2, "0");

function moveDay(day, offset) {
  const date = asDate(day);
  date.setUTCDate(date.getUTCDate() + offset);
  return asDay(date);
}

function monthStart(day, offset = 0) {
  const date = asDate(day);
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + offset);
  return asDay(date);
}

function TimeSelect({ label, value, limit, onChange }) {
  return (
    <label className="field">
      {label}
      <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
        {Array.from({ length: limit }, (_, item) => (
          <option key={item} value={pad(item)}>{pad(item)}{label}</option>
        ))}
      </select>
    </label>
  );
}

export default function ConferenceSchedule({ values, onChange }) {
  const dialog = useRef(null);
  const calendar = useRef(null);
  const [field, setField] = useState(null);
  const [selected, setSelected] = useState("");
  const [cursor, setCursor] = useState("");
  const [hour, setHour] = useState("09");
  const [minute, setMinute] = useState("00");
  const today = koreaToday.format(new Date());
  const month = cursor ? monthStart(cursor) : null;
  const firstDayOfWeek = month ? asDate(month).getUTCDay() : 0;
  const days = month ? asDate(moveDay(monthStart(month, 1), -1)).getUTCDate() : 0;

  function open(name, label, previous) {
    const [day, time] = values[name].split("T");
    const [selectedHour, selectedMinute] = (time || (previous ? "18:00" : "09:00")).split(":");
    const referenceDay = previous && values[previous]?.split("T")[0];
    setField({ name, label });
    setSelected(day);
    setCursor(day || referenceDay || today);
    setHour(selectedHour);
    setMinute(selectedMinute);
    dialog.current.showModal();
  }

  function selectDay(day) {
    setSelected(day);
    setCursor(day);
  }

  function moveFocus(event, day) {
    const offset = daysByKey[event.key];
    if (!offset) return;
    event.preventDefault();
    const next = moveDay(day, offset);
    setCursor(next);
    requestAnimationFrame(() => calendar.current?.querySelector('[data-day="' + next + '"]')?.focus());
  }

  const warning = values.start && values.end && values.end <= values.start ? "행사 종료를 행사 시작보다 늦게 설정해 주세요."
    : values.open && values.close && values.close <= values.open ? "사전등록 마감을 사전등록 시작보다 늦게 설정해 주세요."
      : values.close && values.end && values.close > values.end ? "사전등록 마감을 행사 종료 이내로 설정해 주세요." : "";

  return (
    <div className="conferenceSchedule">
      {groups.map(({ label, start, end, names, optional }) => (
        <fieldset className="conferenceScheduleGroup" key={label}>
          <legend>{label}</legend>
          <div className="pair">
            {[start, end].map((name, index) => {
              const value = values[name];
              const [day, time] = value.split("T");
              return (
                <div key={name}>
                  <input type="hidden" name={name} value={value} />
                  <button type="button" className="conferenceDateTrigger" aria-haspopup="dialog"
                    aria-label={names[index] + " " + (value ? dateLabel(day) + " " + time : "선택")}
                    onClick={() => open(name, names[index], index ? start : null)}>
                    <CalendarDays size={19} aria-hidden="true" />
                    <span>
                      <small>{names[index]}</small>
                      <strong>{value ? dateLabel(day) + " " + time : "날짜와 시간 선택"}</strong>
                    </span>
                    {value && <Check size={17} className="conferenceDateCheck" aria-hidden="true" />}
                  </button>
                  {optional && value && <button type="button" className="secondary conferenceDateClear"
                    aria-label={names[index] + " 지우기"} onClick={() => onChange(name, "")}>지우기</button>}
                </div>
              );
            })}
          </div>
        </fieldset>
      ))}
      {warning && <p className="conferenceScheduleWarning" role="status">{warning}</p>}
      <dialog ref={dialog} className="conferenceDateDialog" aria-labelledby="conference-date-title">
        <h2 id="conference-date-title">{field?.label} 선택</h2>
        <div className="conferenceCalendarHeader">
          <button type="button" aria-label="이전 달" onClick={() => setCursor(monthStart(cursor, -1))}><ChevronLeft size={19} /></button>
          <strong aria-live="polite">{month && month.slice(0, 4) + "년 " + Number(month.slice(5, 7)) + "월"}</strong>
          <button type="button" aria-label="다음 달" onClick={() => setCursor(monthStart(cursor, 1))}><ChevronRight size={19} /></button>
        </div>
        <div ref={calendar} className="conferenceCalendar" role="group" aria-label="날짜">
          {weekdays.map((day) => <span key={day} className="conferenceWeekday">{day}</span>)}
          {Array.from({ length: firstDayOfWeek }, (_, index) => <span key={"blank-" + index} />)}
          {Array.from({ length: days }, (_, index) => {
            const day = month.slice(0, 8) + pad(index + 1);
            return (
              <button key={day} type="button" data-day={day} tabIndex={day === cursor ? 0 : -1}
                aria-label={dateLabel(day)} aria-pressed={day === selected}
                aria-current={day === today ? "date" : undefined}
                onKeyDown={(event) => moveFocus(event, day)} onClick={() => selectDay(day)}>{index + 1}</button>
            );
          })}
        </div>
        <div className="conferenceCalendarTime">
          <TimeSelect label="시" value={hour} limit={24} onChange={setHour} />
          <TimeSelect label="분" value={minute} limit={60} onChange={setMinute} />
          <button type="button" className="secondary" onClick={() => selectDay(today)}>오늘</button>
        </div>
        <p className="conferenceCalendarPreview" aria-live="polite">
          {selected ? dateLabel(selected) + " " + hour + ":" + minute : "달력에서 날짜를 선택해 주세요."}
        </p>
        <div className="conferenceCalendarActions">
          <button type="button" className="secondary" onClick={() => dialog.current.close()}>취소</button>
          <button type="button" disabled={!selected} onClick={() => {
            onChange(field.name, selected + "T" + hour + ":" + minute);
            dialog.current.close();
          }}>선택 완료</button>
        </div>
      </dialog>
    </div>
  );
}
