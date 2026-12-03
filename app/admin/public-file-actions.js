"use server";

import { fields, portalEnv, requireStaff, withNote } from "../../lib/portal";
import { publicBoardUrl } from "../../lib/public-boards";
import { changeLecture } from "./lecture-actions";
import { managementUrl } from "./management-url";

const fileBoards = ["files", "lecture", "insurance"];

export async function changePublicFile(board, id, operation) {
  await requireStaff();
  if (!fileBoards.includes(board) || !["hide", "publish", "delete"].includes(operation)) return { error: "자료를 확인해 주세요." };
  const { DB } = await portalEnv();
  if (board === "lecture" && await DB.prepare("SELECT 1 FROM lecture_video_cards WHERE file_id=?").bind(id).first()) {
    const result = await changeLecture(id, operation);
    if (!result.ok) return result;
    if (result.cleanupPending) withNote(managementUrl("files", { kind: "lecture", lectureNotice: "cleanup" }), "board-deleted");
    withNote(publicBoardUrl(board), operation === "delete" ? "board-deleted"
      : operation === "publish" ? "board-published" : "board-hidden");
  }
  const result = operation === "delete" ? await DB.prepare("DELETE FROM files WHERE id=?").bind(id).run()
    : await DB.prepare("UPDATE files SET hidden=? WHERE id=?").bind(Number(operation === "hide"), id).run();
  if (!result.meta.changes) return { error: "자료를 찾을 수 없습니다." };
  withNote(publicBoardUrl(board), operation === "delete" ? "board-deleted"
    : operation === "publish" ? "board-published" : "board-hidden");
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
  const result = await DB.prepare("UPDATE files SET name=?,topic=?,speaker=?,description=?,access=? WHERE id=?")
    .bind(name, topic, speaker, description, access, id).run();
  withNote(path, result.meta.changes ? "saved" : "missing");
}
