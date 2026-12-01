export const signupConsentVersion = "2026-12-01-v6";
export const signupMinPasswordLength = 8;
export const signupUsernamePattern = "[a-zA-Z][a-zA-Z0-9_]{3,23}";
const usernameRegex = new RegExp(`^${signupUsernamePattern}$`);
export const isSignupUsername = (value) => usernameRegex.test(value);
export const isSignupEmail = (value) => value.length <= 254 && /^[a-z0-9.!#$%&'*+\/=?^_`{|}~-]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(value);
export const isSignupPassword = (value) => value.length >= signupMinPasswordLength && value.length <= 128 && /[a-z]/i.test(value) && /[0-9]/.test(value);
export const signupPasswordHint = `영문과 숫자를 포함해 ${signupMinPasswordLength}자 이상 입력해 주세요. 대소문자는 자유이며 특수기호도 사용할 수 있습니다.`;

export const signupProfessions = {
  rehab: { label: "재활의학과 전문의", memberType: "regular" },
  resident: { label: "전공의", memberType: "associate" },
  other_specialist: { label: "타과 전문의", memberType: "associate" },
  physician: { label: "일반의사", memberType: "associate" },
  non_physician: { label: "비의사", memberType: "general" },
};

// 전문의의 수련 및 자격 인정 등에 관한 규정 제3조의 전문과목 목록.
export const signupSpecialties = [
  "가정의학과", "결핵과", "내과", "마취통증의학과", "방사선종양학과", "병리과",
  "비뇨의학과", "산부인과", "성형외과", "소아청소년과", "신경과", "신경외과",
  "심장혈관흉부외과", "안과", "영상의학과", "예방의학과", "외과", "응급의학과",
  "이비인후과", "재활의학과", "정신건강의학과", "정형외과", "직업환경의학과",
  "진단검사의학과", "피부과", "핵의학",
];

export const signupMemberTypes = {
  regular: "재활의학과 전문의",
  associate: "의사",
  general: "비의사",
};

export const memberProfessionLabel = ({ profession, membership_type }) =>
  signupProfessions[profession]?.label ?? signupMemberTypes[membership_type];

export const signupNotificationNotice = "의사회 소식과 학술행사 안내를 받을 채널을 선택해 주세요. 가입하기를 누르면 체크된 채널의 수신 설정이 저장됩니다. 채널 선택은 자유이며, 철회 또는 탈퇴 시까지 적용됩니다. 수신 변경은 사무국에 요청할 수 있습니다.";

export const signupProfileNotice = "입력한 병원·수련 정보는 회원 프로필에 기록되며, 정보 삭제 요청 또는 회원 탈퇴 시까지 보유합니다.";

export const signupDataNotice = [
  ["수집 항목", "이름, 닉네임, 로그인 아이디, 연락용 이메일, 비밀번호, 휴대폰 번호, 회원 분류, 해당되는 경우 의사면허번호·전문의 번호·과 분류"],
  ["이용 목적", "회원 계정 생성 및 로그인, 회원 분류와 자격 확인, 계정 및 회원 서비스 이용에 필요한 연락"],
  ["보유 기간", "회원 탈퇴 시까지 보유합니다. 법령에 보존 의무가 있는 정보는 해당 기간 동안 보관합니다."],
  ["동의 거부", "동의를 거부할 수 있습니다. 필수 정보 수집·이용에 동의하지 않으면 가입할 수 없습니다."],
];

export const signupTerms = [
  ["사이트 이용", "대한재활의학과의사회 홈페이지는 의사회 소식, 학술행사 등록, 교육자료 및 회원 서비스를 제공합니다. 일부 서비스는 정회원에게 제공됩니다."],
  ["회원가입과 이용", "가입 시 본인의 정확한 정보를 입력해야 합니다. 가입을 완료하면 바로 로그인해 회원 서비스를 이용할 수 있습니다. 정회원 전용 혜택은 회비 납부와 자격 확인 기준이 적용됩니다."],
  ["계정과 자료 이용", "회원은 로그인 정보를 스스로 관리해야 합니다. 타인 명의의 사용이나 접근 권한이 없는 회원 자료의 무단 공유는 금지합니다."],
  ["회원정보 변경과 탈퇴", "마이페이지의 내 정보에서 회원정보를 수정하거나 탈퇴할 수 있습니다. 계정 이용 문의는 의사회 사무국으로 연락해 주세요."],
  ["약관 변경", "이용약관을 변경할 경우 홈페이지를 통해 변경 내용과 적용일을 안내합니다."],
];
