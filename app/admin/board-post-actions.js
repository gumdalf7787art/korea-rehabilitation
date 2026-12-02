"use server";

import { redirect } from "next/navigation";
import { fields, portalEnv, requireMember, requireStaff } from "../../lib/portal";
import { manageBoardPost, readBoardPost, saveBoardPost } from "../../lib/board-posts";
import { boardAdminUrl } from "./board-navigation";
import { isCommunityBoard, publicBoardUrl } from "../../lib/public-boards";

export async function publicBoardPostChange(board, postId, version, operation, previous, form) {
  form.set("operation", operation);
  return changeBoardPost(board, postId, version, previous, form, true);
}

const boards = ["notices", "insurance", "gallery", "lecture", "files", "qa", "consult"];

function validSource(source) {
  if (!source) return true;
  try {
    return source.length <= 1800 && ["http:", "https:"].includes(new URL(source).protocol);
  } catch {
    return false;
  }
}

export async function submitBoardPost(board, postId, version, _previous, form, publicPage = false) {
  if (!boards.includes(board)) {
    return { error: "게시판을 확인해 주세요." };
  }
  const author = publicPage && isCommunityBoard(board) && !postId
    ? await requireMember(publicBoardUrl(board))
    : await requireStaff();
  const { DB: db, FILES: files } = await portalEnv();
  const title = fields(form, "title");
  const summary = fields(form, "summary");
  const effective = fields(form, "effective");
  const source = fields(form, "source");
  const encoded = fields(form, "blocks");
  if (!title || title.length > 200 || summary.length > 500 || encoded.length > 750000
      || (effective && !/^\d{4}-\d{2}-\d{2}$/.test(effective))
      || !validSource(source)) {
    return { error: "제목, 요약, 날짜와 주소를 확인해 주세요." };
  }
  const previous = postId ? await readBoardPost(db, board, postId) : null;
  if (postId && previous?.updated_at !== version) {
    return { error: "다른 변경사항이 저장됐습니다. 최신 게시물을 열어 다시 수정해 주세요." };
  }
  try {
    const saved = await saveBoardPost({
      db, files, board, previous, title, summary, effective, source, published: previous?.published ?? 1,
      input: JSON.parse(encoded), author,
    });
    if (!saved) return { error: "다른 변경사항이 저장됐습니다. 최신 게시물을 열어 다시 수정해 주세요." };
  } catch (error) {
    return { error: error instanceof SyntaxError ? "본문 형식을 확인해 주세요." : error.message };
  }
  redirect((publicPage ? publicBoardUrl : boardAdminUrl)(board, { note: "saved" }));
}

export async function changeBoardPost(board, postId, version, _previous, form, publicPage = false) {
  await requireStaff();
  const operation = fields(form, "operation");
  if (!boards.includes(board) || !postId || !["hide", "publish", "delete"].includes(operation)) {
    return { error: "게시물과 작업을 확인해 주세요." };
  }
  const { DB } = await portalEnv();
  if (!await manageBoardPost(DB, board, postId, version, operation)) {
    return { error: "다른 변경사항이 저장됐습니다. 최신 게시물을 열어 다시 수정해 주세요." };
  }
  const note = operation === "delete" ? "board-deleted"
    : publicPage ? (operation === "publish" ? "board-published" : "board-hidden") : "saved";
  redirect((publicPage ? publicBoardUrl : boardAdminUrl)(board, { note }));
}

export async function savePublicBoardPost(board, postId, version, previous, form) {
  return submitBoardPost(board, postId, version, previous, form, true);
}

export async function changePublicBoardPost(board, postId, version, previous, form) {
  return changeBoardPost(board, postId, version, previous, form, true);
}
