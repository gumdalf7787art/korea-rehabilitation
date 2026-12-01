"use client";

function validatePassword(form) {
  const password = form.elements.namedItem("password");
  const confirmation = form.elements.namedItem("password_confirmation");
  confirmation.setCustomValidity(confirmation.value && confirmation.value !== password.value
    ? "비밀번호와 비밀번호 확인이 일치하지 않습니다."
    : "");
  return confirmation;
}

export default function JoinForm({ action, children }) {
  return (
    <form className="joinForm" action={action}
      onInput={(event) => {
        if (["password", "password_confirmation"].includes(event.target.name))
          validatePassword(event.currentTarget);
      }}
      onSubmit={(event) => {
        if (!validatePassword(event.currentTarget).reportValidity()) event.preventDefault();
      }}>
      {children}
    </form>
  );
}
