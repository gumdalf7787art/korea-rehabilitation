"use server";

import { fields, portalEnv, requireStaff, withNote } from "../../lib/portal";
import { publicBoardUrl } from "../../lib/public-boards";

const fileBoards = ["files", "lecture", "insurance"];

export async function changePublicFile(board, id, operation) {
  await requireStaff();
  if (!fileBoards.includes(board) || !["hide", "delete"].includes(operation)) return { error: "자료를 확인해 주세요." };
  const { DB } = await portalEnv();
  const sql = operation === "delete" ? "DELETE FROM files WHERE id=?" : "UPDATE files SET hidden=1 WHERE id=?";
  const result = await DB.prepare(sql).bind(id).run();
  if (!result.meta.changes) return { error: "자료를 찾을 수 없습니다." };
  withNote(publicBoardUrl(board), operation === "delete" ? "board-deleted" : "board-hidden");
}

export async function editPublicFile(id, form) {
  await requireStaff();
  const { DB } = await portalEnv();
  const name = fields(form, "name");
  const topic = fields(form, "topic");
  const speaker = fields(form, "speaker");
  const description = fields(form, "description");
  const access = fields(form, "access");
  const path = "/member/reading/" + encodeURIComponent(id);
  if (!name || name.length > 180 || topic.length > 120 || speaker.length > 120
      || description.length > 2000 || !["public", "member"].includes(access)) withNote(path + "?edit=1", "invalid");
  const result = await DB.prepare("UPDATE files SET name=?,topic=?,speaker=?,description=?,access=? WHERE id=? AND hidden=0")
    .bind(name, topic, speaker, description, access, id).run();
  withNote(path, result.meta.changes ? "saved" : "missing");
}
