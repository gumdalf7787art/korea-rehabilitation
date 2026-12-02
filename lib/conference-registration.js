export const conferenceFields = [
  { key: "name", label: "성명", max: 80, autoComplete: "name" },
  { key: "license", label: "의사면허번호", max: 20, inputMode: "numeric" },
  { key: "organization", label: "소속", max: 180, autoComplete: "organization" },
  { key: "phone", label: "휴대전화", max: 25, type: "tel", autoComplete: "tel" },
  { key: "email", label: "이메일", max: 254, type: "email", autoComplete: "email" },
];

export const defaultConferenceFields = {
  name: "required", license: "required", organization: "required", phone: "required", email: "required",
};
export const defaultConferenceCategories = [
  { label: "정회원", fee: 10000 },
  { label: "준회원/비회원", fee: 70000 },
  { label: "전공의", fee: 10000 },
  { label: "타과 원로(만 70세 이상)", fee: 30000 },
  { label: "재활의학과 원로(만 70세 이상)", fee: 10000 },
];
export const unlimitedConferenceCapacity = 2147483647;

export const conferenceCategoryLimit = 20;
export const conferenceMediaBase = "/api/conference-media";
export const conferenceImageLimit = 5 * 1024 * 1024;
export const conferenceImageCount = 20;

export function readConferenceSettings(value) {
  return value ? JSON.parse(value) : null;
}

export function conferenceApplicantFields(settings, member) {
  if (!settings) return null;
  return member ? settings.fields : { ...settings.fields, name: "required", phone: "required" };
}

export function normalizeConferencePhone(value) {
  return value.replace(/[ ()-]/g, "").replace(/^\+82/, "0");
}

export function isConferencePhone(value) {
  return /^\+?\d{9,15}$/.test(value);
}

export function conferenceFeeLabel(fee) {
  return fee ? fee.toLocaleString("ko-KR") + "원" : "무료";
}

export function conferenceFeeSummary(settings, legacyFee) {
  if (!settings?.categories.length) return conferenceFeeLabel(legacyFee);
  return settings.categories.map(({ label, fee }) => label + " " + conferenceFeeLabel(fee)).join(" · ");
}
