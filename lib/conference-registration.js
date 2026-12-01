export const conferenceFields = [
  { key: "name", label: "성명", max: 80, autoComplete: "name" },
  { key: "license", label: "의사면허번호", max: 20, inputMode: "numeric" },
  { key: "organization", label: "소속", max: 180, autoComplete: "organization" },
  { key: "phone", label: "휴대전화", max: 25, type: "tel", autoComplete: "tel" },
  { key: "email", label: "이메일", max: 254, type: "email", autoComplete: "email" },
];

export const defaultConferenceFields = {
  name: "required", license: "optional", organization: "optional", phone: "required", email: "required",
};

export const conferenceCategoryLimit = 20;
export const conferenceMediaBase = "/api/conference-media";
export const conferenceImageLimit = 5 * 1024 * 1024;
export const conferenceImageCount = 20;

export function readConferenceSettings(value) {
  return value ? JSON.parse(value) : null;
}

export function conferenceFeeLabel(fee) {
  return fee ? fee.toLocaleString("ko-KR") + "원" : "무료";
}

export function conferenceFeeSummary(settings, legacyFee) {
  if (!settings?.categories.length) return conferenceFeeLabel(legacyFee);
  return settings.categories.map(({ label, fee }) => label + " " + conferenceFeeLabel(fee)).join(" · ");
}
