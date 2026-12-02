"use server";

import { fields, portalEnv, requireStaff, timestamp, withNote } from "../../../lib/portal";
import { boardPostPath, prepareBoardContent } from "../../../lib/board-posts";
import { redirect } from "next/navigation";
import { isCommunityBoard } from "../../../lib/public-boards";

export async function saveCommunityReply(board, postId, version, _previous, form) {
  await requireStaff();
  const encoded = fields(form, "blocks");
  if (!isCommunityBoard(board) || !encoded || encoded.length > 750000) return { error: "답변 내용을 확인해 주세요." };
  const { DB, FILES } = await portalEnv();
  const now = timestamp();
  try {
    const { blocks, images, body } = await prepareBoardContent(FILES, JSON.parse(encoded), false, {
      prefix: "community-media/", board, previousImages: new Set(),
    });
    if (body.length > 5000) return { error: "답변은 5,000자까지 입력할 수 있습니다." };
    const post = "EXISTS(SELECT 1 FROM community_board_posts WHERE id=? AND board=?)";
    const write = version
      ? DB.prepare(`UPDATE community_board_replies SET body=?,content_blocks=?,updated_at=?
          WHERE post_id=? AND updated_at=? AND ${post}`).bind(body, JSON.stringify(blocks), now, postId, version, postId, board)
      : DB.prepare(`INSERT OR IGNORE INTO community_board_replies(post_id,body,content_blocks,updated_at)
          SELECT ?,?,?,? WHERE ${post}`).bind(postId, body, JSON.stringify(blocks), now, postId, board);
    const saved = "EXISTS(SELECT 1 FROM community_board_replies WHERE post_id=? AND updated_at=?)";
    const [result] = await DB.batch([
      write,
      DB.prepare(`DELETE FROM community_reply_media WHERE post_id=? AND ${saved}`).bind(postId, postId, now),
      DB.prepare(`INSERT INTO community_reply_media(post_id,image_key) SELECT ?,value FROM json_each(?)
        WHERE ${saved}`).bind(postId, JSON.stringify(images), postId, now),
    ]);
    if (!result.meta.changes) return { error: "최신 답변을 열고 다시 저장해 주세요." };
  } catch (error) {
    return { error: error instanceof SyntaxError ? "답변 내용을 확인해 주세요." : error.message };
  }
  redirect(boardPostPath(board, postId) + "?note=legal-reply-saved");
}

export async function completeLegalReply(postId) {
  await requireStaff();
  const { DB } = await portalEnv();
  const result = await DB.prepare(
    `UPDATE community_board_posts SET legal_answered_at=COALESCE(legal_answered_at,?)
     WHERE id=? AND board='consult' AND EXISTS(SELECT 1 FROM community_board_replies WHERE post_id=community_board_posts.id)`
  ).bind(timestamp(), postId).run();
  withNote(boardPostPath("consult", postId), result.meta.changes ? "legal-reply-completed" : "legal-reply-required");
}
