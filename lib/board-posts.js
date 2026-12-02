import "server-only";
import { cache } from "react";
import { normalizeNoticeBlocks, noticePlainText, noticeTextBlock, noticeVideoId } from "@gumdalf7787art/website-writing-module/content";
import { portalEnv, timestamp, id } from "./portal";
import { isCommunityBoard, publicBoardPaths } from "./public-boards";

export const boardMediaBase = "/api/board-media";
export const communityMediaBase = "/api/community-media";
export const boardImageLimit = 5 * 1024 * 1024;
const tables = {
  notices: { table: "articles", column: "section", value: "news", path: "/news/post/" },
  insurance: { table: "articles", column: "section", value: "insurance", path: "/insurance/post/" },
  gallery: { table: "gallery_posts", path: "/news/gallery/" },
  lecture: { table: "resource_board_posts", column: "board", value: "lecture", path: "/education/library/" },
  files: { table: "resource_board_posts", column: "board", value: "files", path: "/member/documents/" },
  qa: { table: "community_board_posts", column: "board", value: "qa", path: publicBoardPaths.qa + "/" },
  consult: { table: "community_board_posts", column: "board", value: "consult", path: publicBoardPaths.consult + "/" },
};

function scope(board) {
  const { table, column, value } = tables[board];
  return { table, condition: column ? `${column}=? AND ` : "", args: column ? [value] : [] };
}

export function boardPostPath(board, postId) {
  return tables[board].path + encodeURIComponent(postId);
}

export function boardPostBlocks(post) {
  if (post?.content_blocks) return JSON.parse(post.content_blocks);
  return (post?.body || "").split(/\r?\n/).filter((line) => line.trim()).map(noticeTextBlock);
}

export async function readBoardPost(db, board, postId) {
  const { table, condition, args } = scope(board);
  return db.prepare(`SELECT * FROM ${table} WHERE ${condition}id=?`).bind(...args, postId).first();
}

export async function managedBoardPosts(db, board, query, offset, limit) {
  const { table, condition, args } = scope(board);
  const { results } = await db.prepare(
    `SELECT id,title,published,updated_at FROM ${table} WHERE ${condition}instr(lower(title),lower(?))>0
     ORDER BY updated_at DESC,id LIMIT ? OFFSET ?`
  ).bind(...args, query, limit, offset).all();
  return results;
}

function resourcePage(board, row) {
  return {
    path: boardPostPath(board, row.id), title: row.title, date: row.updated_at.slice(0, 10), boardVersion: row.updated_at, boardHidden: !row.published,
    author: "대한재활", description: row.body.slice(0, 150) || row.title,
    boardBlocks: boardPostBlocks(row),
  };
}

export const getResourceBoardPost = cache(async (board, postId, includePrivate = false) => {
  const { DB } = await portalEnv();
  const row = await DB.prepare("SELECT * FROM resource_board_posts WHERE id=? AND board=? AND (published=1 OR ?=1)")
    .bind(postId, board, Number(includePrivate)).first();
  return row && resourcePage(board, row);
});

export async function listResourceBoardPosts(board, query = "", includePrivate = false) {
  const { DB } = await portalEnv();
  const { results } = await DB.prepare(
    `SELECT id,title,body,updated_at,published,
      CASE WHEN board='lecture' THEN content_blocks END AS lecture_blocks
     FROM resource_board_posts WHERE board=? AND (published=1 OR ?=1) AND instr(lower(title||' '||body),lower(?))>0 ORDER BY updated_at DESC`
  ).bind(board, Number(includePrivate), query).all();
  return results.map(({ id, title, body, updated_at, published, lecture_blocks }) => {
    const blocks = lecture_blocks ? JSON.parse(lecture_blocks) : [];
    const youtube = noticeVideoId(blocks.find(({ type }) => type === "video")?.id || "");
    const image = blocks.find(({ type }) => type === "image");
    return {
      path: boardPostPath(board, id), title, description: body.slice(0, 150), date: updated_at.slice(0, 10),
      boardVersion: updated_at, boardHidden: !published, youtube,
      thumbnail: youtube ? "https://i.ytimg.com/vi/" + youtube + "/hqdefault.jpg" : image ? boardMediaBase + "/" + image.key : null,
    };
  });
}

function communitySummary(board, row) {
  return {
    path: boardPostPath(board, row.id), title: row.title, description: row.body?.slice(0, 150) || row.title,
    date: row.created_at.slice(0, 10), boardVersion: row.updated_at, boardHidden: !row.published, author: row.nickname || "회원",
  };
}

const communityFrom = `FROM community_board_posts p
  LEFT JOIN members m ON m.id=p.author_id AND m.withdrawn_at IS NULL`;

export const getCommunityBoardPost = cache(async (board, postId, includePrivate, memberId = null) => {
  const { DB } = await portalEnv();
  if (board === "consult") {
    const row = await DB.prepare(
      `WITH authorized AS (
         SELECT p.id,p.title,p.created_at,p.updated_at,p.published,p.legal_answered_at,m.nickname,
           (?1=1 OR coalesce(p.author_id=?2,0)) AS can_read,
           CASE WHEN ?1=1 OR p.author_id=?2 THEN p.content_blocks END AS content_blocks,
           CASE WHEN ?1=1 OR p.author_id=?2 THEN r.body END AS reply_body,
           CASE WHEN ?1=1 OR p.author_id=?2 THEN r.content_blocks END AS reply_blocks,
           CASE WHEN ?1=1 OR p.author_id=?2 THEN r.updated_at END AS reply_updated_at
         ${communityFrom} LEFT JOIN community_board_replies r ON r.post_id=p.id
         WHERE p.board='consult' AND p.id=?3 AND (p.published=1 OR ?1=1)
       ) SELECT * FROM authorized`
    ).bind(Number(includePrivate), memberId, postId).first();
    if (!row) return null;
    return {
      ...communitySummary(board, row),
      description: "법률상담 게시물", membersOnly: true, contentRestricted: !row.can_read,
      boardBlocks: row.can_read ? boardPostBlocks(row) : undefined,
      legal: { answered: Boolean(row.legal_answered_at) },
      reply: communityReply(row),
    };
  }
  const row = await DB.prepare(`SELECT p.*,m.nickname,r.body AS reply_body,r.content_blocks AS reply_blocks,r.updated_at AS reply_updated_at
    ${communityFrom} LEFT JOIN community_board_replies r ON r.post_id=p.id
    WHERE p.board=? AND p.id=? AND (p.published=1 OR ?=1)`)
    .bind(board, postId, Number(includePrivate)).first();
  return row && { ...communitySummary(board, row), boardBlocks: boardPostBlocks(row), reply: communityReply(row) };
});

function communityReply(row) {
  if (!row.reply_updated_at) return null;
  return {
    blocks: boardPostBlocks({ body: row.reply_body, content_blocks: row.reply_blocks }),
    updatedAt: row.reply_updated_at,
  };
}

export async function listCommunityBoardPosts(board, query, includePrivate) {
  const { DB } = await portalEnv();
  const legal = board === "consult";
  const search = legal ? "p.title" : "p.title||' '||p.body";
  const { results } = await DB.prepare(`SELECT p.id,p.title,p.published,p.created_at,p.updated_at,m.nickname
     ${legal ? ",p.legal_answered_at" : ",substr(p.body,1,150) AS body"}
     ${communityFrom} WHERE p.board=? AND (p.published=1 OR ?=1)
     AND instr(lower(${search}),lower(?))>0 ORDER BY p.created_at DESC,p.id`)
    .bind(board, Number(includePrivate), query).all();
  return results.map((row) => ({
    ...communitySummary(board, row), ...(legal && { answered: Boolean(row.legal_answered_at) }),
  }));
}

export async function prepareBoardContent(files, input, allowEmpty = false, { prefix = "board-media/", owner, board, previousImages } = {}) {
  const emptyBody = Array.isArray(input) && input.every((block) => block?.type === "paragraph"
    && !block.text?.trim() && !block.runs?.some((run) => run.text?.trim()));
  const blocks = allowEmpty && emptyBody ? [] : normalizeNoticeBlocks(input);
  const images = [...new Set(blocks.filter(({ type }) => type === "image").map(({ key }) => key))];
  if (images.length > 20) throw new Error("본문에는 이미지를 최대 20개까지 넣을 수 있습니다.");
  for (let index = 0; index < images.length; index += 4) {
    const keys = images.slice(index, index + 4);
    const objects = await Promise.all(keys.map((key) => files.head(prefix + key)));
    if (objects.some((object, i) => {
      if (!object || (owner && object.customMetadata?.owner !== owner)) return true;
      const legalImage = object.customMetadata?.board === "consult";
      return board === "qa" ? legalImage : board === "consult" && !legalImage && !previousImages.has(keys[i]);
    })) {
      throw new Error("첨부 이미지를 찾을 수 없습니다. 이미지를 다시 올려 주세요.");
    }
  }
  const body = noticePlainText(blocks.map((block) => block.type === "image" ? { caption: block.caption } : block)).join("\n\n");
  return { blocks, images, body };
}

export async function saveBoardPost({ db, files, board, previous, title, summary, effective, source, published, input, author }) {
  const community = isCommunityBoard(board);
  const oldGalleryCover = board === "gallery" && previous?.image_key?.startsWith("site-management/gallery/");
  const { blocks, images, body } = await prepareBoardContent(files, input, oldGalleryCover,
    community ? {
      prefix: "community-media/", owner: author.role === "staff" ? undefined : author.id, board,
      previousImages: board === "consult" ? new Set(boardPostBlocks(previous).filter((block) => block.type === "image").map((block) => block.key)) : undefined,
    } : undefined);
  const { table, column, value } = tables[board];
  const { condition, args } = scope(board);
  const postId = previous?.id || id();
  const now = timestamp();
  const fields = { title, body, content_blocks: JSON.stringify(blocks), published, updated_at: now };
  if (community && !previous) Object.assign(fields, { author_id: author.id, created_at: now });
  if (table === "articles") Object.assign(fields, { summary: summary || body.slice(0, 150) || title, effective_on: effective, source_url: source });
  if (board === "gallery") {
    fields.image_key = images.length ? "board-media/" + images[0] : previous?.image_key;
    if (!fields.image_key || (!images.length && fields.image_key.startsWith("board-media/"))) {
      throw new Error("포토갤러리 본문에는 대표 사진으로 사용할 이미지를 한 장 이상 넣어 주세요.");
    }
  }
  const keys = Object.keys(fields);
  const update = previous
    ? db.prepare(`UPDATE ${table} SET ${keys.map((key) => key + "=?").join(",")} WHERE ${condition}id=? AND updated_at=?`)
      .bind(...Object.values(fields), ...args, postId, previous.updated_at)
    : db.prepare(`INSERT INTO ${table}(id,${[...keys, ...(column ? [column] : [])].join(",")})
        VALUES(${Array(1 + keys.length + Number(Boolean(column))).fill("?").join(",")})`)
      .bind(postId, ...Object.values(fields), ...args);
  const savedAt = `EXISTS(SELECT 1 FROM ${table} WHERE ${condition}id=? AND updated_at=?)`;
  const mediaTable = community ? "community_board_media" : "board_post_media";
  const [result] = await db.batch([
    update,
    db.prepare(`DELETE FROM ${mediaTable} WHERE board=? AND post_id=? AND ${savedAt}`)
      .bind(board, postId, ...args, postId, now),
    db.prepare(`INSERT INTO ${mediaTable}(board,post_id,image_key)
      SELECT ?,?,value FROM json_each(?) WHERE ${savedAt}`)
      .bind(board, postId, JSON.stringify(images), ...args, postId, now),
  ]);
  return Boolean(result.meta.changes);
}

export async function manageBoardPost(db, board, postId, version, operation) {
  const { table, condition, args } = scope(board);
  const match = `${condition}id=? AND updated_at=?`;
  if (operation !== "delete") {
    const result = await db.prepare(`UPDATE ${table} SET published=?,updated_at=? WHERE ${match}`)
      .bind(Number(operation === "publish"), timestamp(), ...args, postId, version).run();
    return Boolean(result.meta.changes);
  }
  if (isCommunityBoard(board)) {
    const result = await db.prepare(`DELETE FROM ${table} WHERE ${match}`).bind(...args, postId, version).run();
    return Boolean(result.meta.changes);
  }
  const [result] = await db.batch([
    db.prepare(`DELETE FROM ${table} WHERE ${match}`).bind(...args, postId, version),
    db.prepare(`DELETE FROM board_post_media WHERE board=? AND post_id=?
      AND NOT EXISTS(SELECT 1 FROM ${table} WHERE ${condition}id=?)`).bind(board, postId, ...args, postId),
  ]);
  return Boolean(result.meta.changes);
}
