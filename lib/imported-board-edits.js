import "server-only";
import { cache } from "react";
import { portalEnv } from "./portal";

export const importedBoardEdits = cache(async () => {
  const { DB } = await portalEnv();
  const { results } = await DB.prepare("SELECT * FROM imported_board_edits").all();
  const byPath = new Map();
  for (const edit of results) {
    byPath.set(edit.path, edit);
    for (const alias of JSON.parse(edit.aliases)) byPath.set(alias, edit);
  }
  return byPath;
});

export function applyImportedBoardEdit(page, edits) {
  const edit = edits.get(page.path);
  if (!edit) return page;
  return {
    ...page, title: edit.title, description: edit.body.slice(0, 150) || edit.title,
    paragraphs: undefined, boardBlocks: JSON.parse(edit.content_blocks),
  };
}
