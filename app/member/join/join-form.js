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

function updateConditionalFields(form) {
  const {
    membership_type: type, license, specialist_number: specialist,
    sms_opt_in: sms, mobile_phone: phone, profile_consent: profileConsent,
  } = form.elements;
  const physician = type.value === "regular" || type.value === "associate";
  license.required = physician;
  specialist.required = type.value === "regular";
  license.disabled = specialist.disabled = type.value === "general";
  phone.required = sms.checked;
  profileConsent.required = profileFields.some((name) => form.elements.namedItem(name).value.trim());
}

export default function JoinForm({ action, children }) {
  return (
    <form className="joinForm" action={action}
      onInput={(event) => {
        if (["password", "password_confirmation"].includes(event.target.name))
          validatePassword(event.currentTarget);
        if (["membership_type", "sms_opt_in", ...profileFields].includes(event.target.name))
          updateConditionalFields(event.currentTarget);
      }}
      onSubmit={(event) => {
        updateConditionalFields(event.currentTarget);
        validatePassword(event.currentTarget);
        if (!event.currentTarget.reportValidity()) event.preventDefault();
      }}>
      {children}
    </form>
  );
}
