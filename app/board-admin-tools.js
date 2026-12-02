import Link from "next/link";
import { PenLine } from "lucide-react";
import { portalEnv } from "../lib/portal";
import { galleryPosts } from "../lib/content";
import { boardReturnHref, publicBoardNames, publicBoardForPath, publicBoardUrl } from "../lib/public-boards";
import BoardPostManager, { isBoardComposing } from "./admin/board-post-manager";
import { changePublicImportedPost, ImportedBoardEditor } from "./admin/boards";
import { publicBoardPostChange } from "./admin/board-post-actions";
import { changePublicFile } from "./admin/public-file-actions";
import BoardAdminButtons from "./board-admin-buttons";
import { Note } from "./member/ui";
import "./board-admin-tools.css";
import "./member/portal.css";

const importedGallery = new Set(galleryPosts.map(({ path }) => path));
const directNotes = ["saved", "board-deleted", "board-hidden", "board-published"];

export function BoardWriteButton({ board }) {
  return <div className="boardTools boardToolsTop">
    <Link className="boardToolsWrite" href={publicBoardUrl(board, { write: "1" })}>
      <PenLine size={16} aria-hidden="true" />글쓰기
    </Link>
  </div>;
}

export function BoardPostFooter({ post, list, staff, fileBoard }) {
  return <footer className="boardToolsFooter">
    <div className="boardTools"><Link className="boardToolsBack" href={boardReturnHref(post.path, list)}>목록으로</Link></div>
    {staff && <PublicBoardPostTools post={post} fileBoard={fileBoard} />}
  </footer>;
}

export function BoardPublicNote({ code }) {
  return directNotes.includes(code) ? <div className="portal boardToolsNote"><Note code={code} /></div> : null;
}

export function isPublicBoardEditing(query) {
  return isBoardComposing(query) || typeof query.imported === "string";
}

export async function PublicBoardEditor({ board, query }) {
  const { DB } = await portalEnv();
  return <div className="portal boardToolsEditor" aria-label={publicBoardNames[board] + " 글 편집"}>
    {typeof query.imported === "string"
      ? <ImportedBoardEditor db={DB} board={board} path={query.imported} publicPage />
      : <BoardPostManager db={DB} board={board} query={query} publicPage />}
  </div>;
}

function PublicBoardPostTools({ post, fileBoard = "files" }) {
  const { path, title, boardVersion, boardHidden = false } = post;
  const id = path.split("/").at(-1);
  const operation = boardHidden ? "publish" : "hide";
  if (path.startsWith("/member/reading/")) {
    return <BoardAdminButtons title={title} hidden={boardHidden} edit={path + "?edit=1"}
      visibility={changePublicFile.bind(null, fileBoard, id, operation)}
      remove={changePublicFile.bind(null, fileBoard, id, "delete")} />;
  }
  const board = publicBoardForPath(path);
  if (!board) return null;
  if (boardVersion) return <BoardAdminButtons title={title} hidden={boardHidden}
    edit={publicBoardUrl(board, { edit: id })}
    visibility={publicBoardPostChange.bind(null, board, id, boardVersion, operation)}
    remove={publicBoardPostChange.bind(null, board, id, boardVersion, "delete")} />;
  if (board === "notices" || board === "insurance" || importedGallery.has(path)) {
    return <BoardAdminButtons title={title} hidden={boardHidden}
      edit={publicBoardUrl(board, { imported: path })}
      visibility={changePublicImportedPost.bind(null, board, path, operation)}
      remove={changePublicImportedPost.bind(null, board, path, "delete")} />;
  }
  return null;
}
