"use client";

import { isSignupEmail, isSignupPassword, signupPasswordHint } from "../../../lib/member-consent";

function updateValidity(input, valid, message) {
  const invalid = Boolean(input.value) && !valid;
  input.setCustomValidity(invalid ? message : "");
  input.dataset.validation = invalid ? "invalid" : input.value ? "valid" : "";
  if (invalid) input.setAttribute("aria-invalid", "true");
  else input.removeAttribute("aria-invalid");
}

function validateAccountFields(form) {
  const { email, password, password_confirmation: confirmation } = form.elements;
  updateValidity(email, isSignupEmail(email.value), "이메일 형식을 확인해 주세요.");
  updateValidity(password, isSignupPassword(password.value), signupPasswordHint);
  updateValidity(confirmation, confirmation.value === password.value, "비밀번호가 일치하지 않습니다.");
}

function updateConditionalFields(form, changed) {
  const { profession: type, license, specialist_number: specialist, specialty } = form.elements;
  const hasLicense = Boolean(license.value.trim());
  if (!hasLicense && (changed === "license" || changed === "submit")) type.value = "non_physician";
  if (hasLicense && changed === "license" && type.value === "non_physician") type.value = "";
  type.setCustomValidity(hasLicense && type.value === "non_physician"
    ? "의사면허번호를 입력한 경우 해당하는 의사 직군을 선택해 주세요."
    : "");
  specialist.required = hasLicense && type.value === "rehab";
  specialty.required = hasLicense && type.value === "other_specialist";
}

export default function JoinForm({ action, children }) {
  return (
    <form className="joinForm" action={action}
      onInput={(event) => {
        if (["email", "password", "password_confirmation"].includes(event.target.name))
          validateAccountFields(event.currentTarget);
        if (["profession", "license"].includes(event.target.name))
          updateConditionalFields(event.currentTarget, event.target.name);
      }}
      onSubmit={(event) => {
        updateConditionalFields(event.currentTarget, "submit");
        validateAccountFields(event.currentTarget);
        if (!event.currentTarget.reportValidity()) event.preventDefault();
      }}>
      {children}
    </form>
  );
}
