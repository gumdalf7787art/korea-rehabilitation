export const publicBoardPaths = {
  notices: "/news/notices",
  insurance: "/insurance/notices",
  gallery: "/news/gallery",
  lecture: "/education/library",
  files: "/member/documents",
};

export const publicBoardNames = {
  notices: "공지사항", insurance: "보험", gallery: "포토갤러리", lecture: "학술동영상", files: "자료실",
};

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
