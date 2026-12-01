"use client";

import { useRef, useState } from "react";
import { isSignupUsername, signupUsernamePattern } from "../../../lib/member-consent";
import { checkUsernameAvailability } from "../actions";

const messages = {
  idle: "영문으로 시작하며 영문, 숫자, 밑줄을 사용해 4~24자로 입력해 주세요.",
  invalid: "영문으로 시작하는 4~24자의 영문, 숫자, 밑줄을 입력해 주세요.",
  checking: "중복을 확인하고 있습니다.",
  available: "사용할 수 있는 아이디입니다.",
  taken: "이미 사용 중인 아이디입니다.",
  rate: "확인 요청이 많습니다. 잠시 후 다시 시도해 주세요.",
  error: "아이디를 확인할 수 없습니다. 다시 시도해 주세요.",
};

export default function UsernameField() {
  const input = useRef(null);
  const revision = useRef(0);
  const [status, setStatus] = useState("idle");

  async function check() {
    const value = input.current.value;
    const current = ++revision.current;
    if (!isSignupUsername(value)) {
      setStatus("invalid");
      input.current.focus();
      return;
    }
    setStatus("checking");
    try {
      const result = await checkUsernameAvailability(value);
      if (current === revision.current && input.current?.value === value) setStatus(result);
    } catch {
      if (current === revision.current) setStatus("error");
    }
  }

  return (
    <div className="joinUsername joinFullField">
      <label htmlFor="join-username">아이디 <span className="joinRequired" aria-hidden="true">*</span></label>
      <div className="joinUsernameInput">
        <input id="join-username" ref={input} name="username" required autoComplete="username" autoCapitalize="none"
          spellCheck={false} minLength={4} maxLength={24} pattern={signupUsernamePattern}
          aria-describedby="join-username-status" aria-invalid={status === "invalid" || status === "taken" || undefined}
          onChange={() => { revision.current++; setStatus("idle"); }} />
        <button type="button" className="secondary" disabled={status === "checking"} onClick={check}>아이디 중복 확인</button>
      </div>
      <p className="joinHelp" id="join-username-status" aria-live="polite" data-status={status}>{messages[status]}</p>
    </div>
  );
}
