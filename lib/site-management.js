import "server-only";
import { cache } from "react";
import { galleryPosts } from "./content";
import { portalEnv, timestamp } from "./portal";
import { applyImportedBoardEdit, importedBoardEdits } from "./imported-board-edits";

export const bannerVisibility = "published=1 AND (starts_at IS NULL OR starts_at<=?1) AND (ends_at IS NULL OR ends_at>?1)";

export async function activeBanners() {
  const { DB } = await portalEnv();
  const { results } = await DB.prepare(
    `SELECT id,kind,title,body,link,image_key,updated_at FROM site_banners WHERE ${bannerVisibility} ORDER BY updated_at DESC,id`
  ).bind(timestamp()).all();
  return results.map(({ image_key, title, ...row }) => ({
    ...row,
    ...(row.kind === "notice" ? { title } : {}),
    image: image_key ? "/api/site-media/banner/" + row.id : "",
  }));
}

export const boardPathVisibility = cache(async () => {
  const { DB } = await portalEnv();
  const { results } = await DB.prepare("SELECT path,deleted FROM hidden_board_posts").all();
  return new Map(results.map(({ path, deleted }) => [path, deleted ? "deleted" : "private"]));
});

export const hiddenBoardPaths = cache(async () => new Set((await boardPathVisibility()).keys()));

export function visibleImportedBoardPost(post, visibility, includePrivate) {
  const status = visibility.get(post.path);
  if (status === "deleted" || (status === "private" && !includePrivate)) return null;
  return status === "private" ? { ...post, boardHidden: true } : post;
}

function galleryPage(row) {
  const path = "/news/gallery/" + row.id;
  const cover = "/api/site-media/gallery/" + row.id;
  return {
    path, cover, title: row.title, date: row.updated_at.slice(0, 10), boardVersion: row.updated_at, boardHidden: !row.published,
    description: row.body.slice(0, 150) || row.title,
    ...(row.content_blocks ? { boardBlocks: JSON.parse(row.content_blocks) }
      : { paragraphs: row.body.split(/\n+/).filter(Boolean) }),
    images: row.image_key.startsWith("board-media/") ? [] : [cover], author: "대한재활",
  };
}

export async function publicGallery(includePrivate = false) {
  const { DB } = await portalEnv();
  const [{ results }, visibility, edits] = await Promise.all([
    DB.prepare("SELECT * FROM gallery_posts WHERE (published=1 OR ?=1) ORDER BY updated_at DESC").bind(Number(includePrivate)).all(),
    boardPathVisibility(),
    importedBoardEdits(),
  ]);
  return [...results.map(galleryPage), ...galleryPosts.map((post) => visibleImportedBoardPost(post, visibility, includePrivate)).filter(Boolean)
    .map((post) => applyImportedBoardEdit(post, edits))]
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function getGalleryPost(id, includePrivate = false) {
  const { DB } = await portalEnv();
  const row = await DB.prepare("SELECT * FROM gallery_posts WHERE id=? AND (published=1 OR ?=1)").bind(id, Number(includePrivate)).first();
  return row ? galleryPage(row) : null;
}
