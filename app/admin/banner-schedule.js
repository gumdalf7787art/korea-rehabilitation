"use client";

import { CalendarDays } from "lucide-react";
import { useRef, useState } from "react";

const hours = Array.from({ length: 24 }, (_, value) => String(value).padStart(2, "0"));
const minutes = Array.from({ length: 60 }, (_, value) => String(value).padStart(2, "0"));
const dayFormatter = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric", weekday: "short",
});
const koreaDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" });

function scheduleLabel(value) {
  const [date, time] = value.split("T");
  return dayFormatter.format(new Date(date + "T00:00:00+09:00")) + " " + time;
}

export default function BannerSchedule({ initialStart, initialEnd }) {
  const [start, setStart] = useState(initialStart);
  const [end, setEnd] = useState(initialEnd);
  const [editing, setEditing] = useState("start");
  const [date, setDate] = useState("");
  const [hour, setHour] = useState("00");
  const [minute, setMinute] = useState("00");
  const [error, setError] = useState("");
  const dialog = useRef(null);
  const dateField = useRef(null);

  function open(field) {
    const value = field === "start" ? start : end;
    const [selectedDate, time] = value.split("T");
    const [selectedHour, selectedMinute] = (time || (field === "start" ? "00:00" : "23:59")).split(":");
    setEditing(field);
    setDate(selectedDate || koreaDate.format(new Date()));
    setHour(selectedHour);
    setMinute(selectedMinute);
    setError("");
    dialog.current.showModal();
  }

  function apply() {
    if (!date || !dateField.current.validity.valid) {
      setError("날짜를 선택해 주세요.");
      dateField.current.focus();
      return;
    }
    const value = date + "T" + hour + ":" + minute;
    const invalid = editing === "start" ? end && value >= end : start && value <= start;
    if (invalid) {
      setError("노출 종료는 시작보다 늦어야 합니다.");
      return;
    }
    (editing === "start" ? setStart : setEnd)(value);
    dialog.current.close();
  }

  return (
    <fieldset className="bannerSchedule">
      <legend>노출 기간 <small>한국 시간</small></legend>
      <div className="pair">
        {[["start", "노출 시작", start, setStart, "공개 즉시"], ["end", "노출 종료", end, setEnd, "종료일 없음"]]
          .map(([name, label, value, setValue, empty]) => (
            <div className="bannerScheduleField" key={name}>
              <span>{label}</span>
              <input type="hidden" name={name} value={value} />
              <button type="button" className="secondary bannerScheduleTrigger" aria-haspopup="dialog"
                aria-label={label + " 설정, " + (value ? scheduleLabel(value) : empty)}
                onClick={() => open(name)}>
                <CalendarDays size={18} aria-hidden="true" />
                {value ? scheduleLabel(value) : empty}
              </button>
              {value && <button type="button" className="bannerScheduleClear"
                aria-label={label + " 설정 지우기"} onClick={() => setValue("")}>지우기</button>}
            </div>
          ))}
      </div>
      <dialog ref={dialog} className="bannerScheduleDialog" aria-labelledby="bannerScheduleTitle"
        onKeyDown={(event) => {
          if (event.key === "Enter" && event.target.tagName === "INPUT") event.preventDefault();
        }}>
        <h2 id="bannerScheduleTitle">{editing === "start" ? "노출 시작" : "노출 종료"} 설정</h2>
        <div className="bannerScheduleDate">
          <label className="field">
            날짜
            <input ref={dateField} type="date" value={date} min="0001-01-01" max="9999-12-31"
              onChange={(event) => { setDate(event.target.value); setError(""); }} />
          </label>
          <button type="button" className="secondary" onClick={() => { setDate(koreaDate.format(new Date())); setError(""); }}>오늘</button>
        </div>
        <div className="bannerScheduleTime">
          <label className="field">
            시
            <select aria-label="시" value={hour} onChange={(event) => { setHour(event.target.value); setError(""); }}>
              {hours.map((value) => <option value={value} key={value}>{value}시</option>)}
            </select>
          </label>
          <label className="field">
            분
            <select aria-label="분" value={minute} onChange={(event) => { setMinute(event.target.value); setError(""); }}>
              {minutes.map((value) => <option value={value} key={value}>{value}분</option>)}
            </select>
          </label>
        </div>
        {error && <p className="bannerScheduleError" role="alert">{error}</p>}
        <div className="bannerScheduleActions">
          <button type="button" className="secondary" onClick={() => dialog.current.close()}>취소</button>
          <button type="button" onClick={apply}>선택 완료</button>
        </div>
      </dialog>
    </fieldset>
  );
}
