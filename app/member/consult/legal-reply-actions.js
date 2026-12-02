"use server";

import { fields, portalEnv, requireStaff, timestamp, withNote } from "../../../lib/portal";
import { boardPostPath } from "../../../lib/board-posts";

export async function saveLegalReply(postId, form) {
  await requireStaff();
  const reply = fields(form, "reply");
  const path = boardPostPath("consult", postId);
  if (!reply || reply.length > 5000) withNote(path, "invalid");
  const { DB } = await portalEnv();
  const result = await DB.prepare(
    "UPDATE community_board_posts SET legal_reply=?,legal_replied_at=? WHERE id=? AND board='consult'"
  ).bind(reply, timestamp(), postId).run();
  withNote(path, result.meta.changes ? "legal-reply-saved" : "missing");
}

export async function completeLegalReply(postId) {
  await requireStaff();
  const { DB } = await portalEnv();
  const result = await DB.prepare(
    `UPDATE community_board_posts SET legal_answered_at=COALESCE(legal_answered_at,?)
     WHERE id=? AND board='consult' AND length(trim(legal_reply))>0`
  ).bind(timestamp(), postId).run();
  withNote(boardPostPath("consult", postId), result.meta.changes ? "legal-reply-completed" : "legal-reply-required");
}
