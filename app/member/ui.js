export function Frame({ title, description, narrow = false, className = "", children }) {
  return (
    <article className={["portal", narrow && "narrow", className].filter(Boolean).join(" ")}>
      <h1>{title}</h1>
      {description && <p className="intro">{description}</p>}
      {children}
    </article>
  );
}
export function Field({ title, children, ...props }) {
  return (
    <label className="field">
      {title}
      {children || <input {...props} />}
    </label>
  );
}
const notes = {
  invalid: "입력값과 필수 항목을 확인해 주세요.",
  passwordMismatch: "비밀번호와 비밀번호 확인이 일치하지 않습니다.",
  consentChanged: "가입 안내가 변경되었습니다. 최신 약관과 개인정보 안내를 확인해 주세요.",
  licenseRequired: "회원 분류에 맞는 면허번호를 숫자로 입력해 주세요.",
  memberTypeRequired: "의사면허번호를 입력한 경우 해당하는 의사 직군을 선택해 주세요.",
  specialtyRequired: "목록에서 해당하는 전문과목을 선택해 주세요.",
  usernameInvalid: "영문으로 시작하는 4~24자의 영문, 숫자, 밑줄을 입력해 주세요.",
  usernameTaken: "이미 사용 중인 아이디입니다. 다른 아이디를 입력해 주세요.",
  phoneRequired: "올바른 휴대폰 번호를 입력해 주세요.",
  emailInvalid: "올바른 이메일 주소를 입력해 주세요.",
  profileDuplicate: "다른 회원이 사용 중인 이메일이나 의사면허번호가 있는지 확인해 주세요.",
  credentials: "로그인 정보와 비밀번호를 확인해 주세요.",
  rate: "요청이 많습니다. 15분 후 다시 시도해 주세요.",
  duplicate:
    "등록 정보를 확인해 주세요. 기존 회원이거나 가입에 어려움이 있으면 사무국에 문의해 주세요.",
  joined: "가입이 완료되었습니다. 로그인된 상태로 마이페이지를 이용할 수 있습니다.",
  registered: "신청 결과를 아래에서 확인해 주세요.",
  eventChanged: "행사 등록 정보가 변경됐습니다. 최신 항목과 등록비를 확인한 뒤 다시 신청해 주세요.",
  eventApplication: "등록 구분을 선택하고 필수 항목과 연락처 형식을 확인해 주세요.",
  cancelled: "신청을 취소했습니다.",
  unavailable:
    "현재 상태에서 요청을 처리할 수 없습니다. 아래의 신청 상태를 확인해 주세요.",
  approval: "정회원 전용 서비스입니다.",
  sent: "문의를 접수했습니다.",
  qrSmsSetup: "QR이 발급되었습니다. 문자 서비스의 인증키와 발신번호를 연결한 후 명부에서 발송하세요.",
  qrSmsPhone: "QR이 발급되었습니다. 발송 가능한 휴대전화 번호를 확인하세요.",
  qrSmsSent: "QR 문자 발송을 접수했습니다.",
  qrSmsFailed: "문자 발송에 실패했습니다. 설정 확인 후 명부에서 다시 발송하세요.",
  qrSmsUnknown: "문자 서비스에서 발송 결과를 확인해 주세요.",
  saved: "저장했습니다.",
  "board-deleted": "게시물을 삭제했습니다.",
  "board-hidden": "게시물을 비공개로 전환했습니다.",
  "board-published": "게시물을 다시 공개했습니다.",
  "legal-reply-saved": "답변을 저장했습니다.",
  "legal-reply-completed": "답변 완료로 표시했습니다.",
  "legal-reply-required": "답변을 먼저 등록해 주세요.",
  stale: "다른 변경사항이 먼저 저장됐습니다. 최신 내용을 확인한 뒤 다시 저장해 주세요.",
  siteImage: "2MB 이하의 PNG, JPG 또는 WebP 이미지를 확인해 주세요.",
  profileUpdated: "회원 정보를 수정했습니다.",
  withdrawn: "회원 탈퇴가 완료되었습니다.",
  forbidden: "사무국 권한이 필요합니다.",
  file: "파일 형식 또는 크기, 자료 정보를 확인해 주세요.",
  missing: "대상을 찾을 수 없습니다.",
  storage:
    "파일을 저장할 수 없습니다. 연결 상태를 확인한 후 다시 시도해 주세요.",
};
export function Note({ code }) {
  return typeof code === "string" && Object.hasOwn(notes, code) ? (
    <p className="notice" role="status">
      {notes[code]}
    </p>
  ) : null;
}
export function Empty({ children }) {
  return <p className="muted">{children}</p>;
}
export const statusName = {
  registered: "등록",
  waiting: "대기",
  cancelled: "취소",
};
