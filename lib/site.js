export const siteName = "대한재활의학과의사회";
export const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://www.rm.or.kr"
).replace(/\/$/, "");
export const description =
  "대한재활의학과의사회 공식 홈페이지. 학술대회와 재활 초음파 워크숍, 보험·청구 자료, 정회원 지원과 의사회 소식을 확인하세요.";
export const medicalNewsPage = { path: "/member/medical-news", title: "최근 의료계 뉴스" };
export const conferenceRegistrationPage = { path: "/education/registration", title: "학술대회 등록 확인" };
export const conferenceHandoutsPage = { path: "/education/handouts", title: "학술대회 강의안" };
export const legalConsultationPage = { path: "/member/consult/insurance", title: "법률상담" };
export const menus = [
  [siteName, [
    ["/about/greeting", "인사말"], ["/about/history", "연혁 및 주요활동"],
    ["/about/rules", "회칙"], ["/about/organization", "조직도"], ["/about/contact", "오시는길"],
  ]],
  ["공지 및 게시판", [
    ["/news/notices", "공지사항"], ["/education/library", "학술동영상"],
    ["/member/documents", "자료실"], ["/insurance/notices", "보험"],
    ["/news/gallery", "포토갤러리"],
  ]],
  ["학술대회", [
    ["/education/calendar", "학술대회"],
    [conferenceHandoutsPage.path, conferenceHandoutsPage.title],
    [conferenceRegistrationPage.path, conferenceRegistrationPage.title],
  ]],
  ["회원게시판", [
    ["/member/consult/qa", "Q&A게시판"], [legalConsultationPage.path, legalConsultationPage.title],
    [medicalNewsPage.path, medicalNewsPage.title],
  ]],
];
