"use client";

function validatePassword(form) {
  const password = form.elements.namedItem("password");
  const confirmation = form.elements.namedItem("password_confirmation");
  confirmation.setCustomValidity(confirmation.value && confirmation.value !== password.value
    ? "비밀번호와 비밀번호 확인이 일치하지 않습니다."
    : "");
  return confirmation;
}

const profileFields = ["organization", "hospital_address", "medical_school", "training_hospital"];

function updateConditionalFields(form, changed) {
  const {
    membership_type: type, license, specialist_number: specialist,
    profile_consent: profileConsent,
  } = form.elements;
  const hasLicense = Boolean(license.value.trim());
  if (!hasLicense && (changed === "license" || changed === "submit")) type.value = "general";
  if (hasLicense && changed === "license" && type.value === "general") type.value = "";
  type.setCustomValidity(hasLicense && type.value === "general"
    ? "의사면허번호를 입력한 경우 정회원 또는 준회원을 선택해 주세요."
    : "");
  specialist.required = hasLicense && type.value === "regular";
  profileConsent.required = profileFields.some((name) => form.elements.namedItem(name).value.trim());
}

export default function JoinForm({ action, children }) {
  return (
    <form className="joinForm" action={action}
      onInput={(event) => {
        if (["password", "password_confirmation"].includes(event.target.name))
          validatePassword(event.currentTarget);
        if (["membership_type", "license", ...profileFields].includes(event.target.name))
          updateConditionalFields(event.currentTarget, event.target.name);
      }}
      onSubmit={(event) => {
        updateConditionalFields(event.currentTarget, "submit");
        validatePassword(event.currentTarget);
        if (!event.currentTarget.reportValidity()) event.preventDefault();
      }}>
      {children}
    </form>
  );
}
