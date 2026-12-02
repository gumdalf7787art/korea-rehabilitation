export const publicBoardPaths = {
  notices: "/news/notices",
  insurance: "/insurance/notices",
  gallery: "/news/gallery",
  lecture: "/education/library",
  files: "/member/documents",
  qa: "/member/consult/qa",
  consult: "/member/consult/insurance",
};

export const publicBoardNames = {
  notices: "공지사항", insurance: "보험", gallery: "포토갤러리", lecture: "학술동영상", files: "자료실",
  qa: "Q&A게시판", consult: "법률상담",
};

export const isCommunityBoard = (board) => board === "qa" || board === "consult";

export function publicBoardUrl(board, params) {
  const path = publicBoardPaths[board];
  return params ? path + "?" + new URLSearchParams(params) : path;
}

export function publicBoardForPath(path) {
  if (path.startsWith("/news/post/")) return "notices";
  if (path.startsWith("/insurance/post/")) return "insurance";
  return Object.keys(publicBoardPaths).find((board) =>
    path === publicBoardPaths[board] || path.startsWith(publicBoardPaths[board] + "/"));
}

const fileListPaths = [publicBoardPaths.files, publicBoardPaths.lecture, publicBoardPaths.insurance, "/insurance/forms"];

export function boardListHref(path, { q, type, p, event, conference, room } = {}) {
  const params = new URLSearchParams();
  if (typeof q === "string" && q) params.set("q", q.slice(0, 100));
  if (type === "title") params.set("type", type);
  if (/^[1-9]\d{0,8}$/.test(String(p)) && Number(p) > 1) params.set("p", String(p));
  if (path === publicBoardPaths.files && typeof event === "string" && event) params.set("event", event.slice(0, 80));
  if (path === publicBoardPaths.lecture && typeof conference === "string" && conference && conference.length <= 100) {
    params.set("conference", conference);
    if (typeof room === "string" && /^[A-Z]$/.test(room)) params.set("room", room);
  }
  return params.size ? path + "?" + params : path;
}

export function boardPostHref(postPath, listHref) {
  return postPath + "?" + new URLSearchParams({ list: listHref });
}

export function boardReturnHref(postPath, value) {
  const isFile = postPath.startsWith("/member/reading/");
  const board = publicBoardForPath(postPath);
  const fallback = isFile ? publicBoardPaths.files : publicBoardPaths[board] || "/news/policy";
  if (typeof value !== "string") return fallback;
  const [path, search = ""] = value.split("?", 2);
  if (!(isFile ? fileListPaths.includes(path) : path === fallback)) return fallback;
  return boardListHref(path, Object.fromEntries(new URLSearchParams(search)));
}
