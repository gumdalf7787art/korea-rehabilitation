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

export const hiddenBoardPaths = cache(async () => {
  const { DB } = await portalEnv();
  const { results } = await DB.prepare("SELECT path FROM hidden_board_posts").all();
  return new Set(results.map(({ path }) => path));
});

function galleryPage(row) {
  const path = "/news/gallery/" + row.id;
  const cover = "/api/site-media/gallery/" + row.id;
  return {
    path, cover, title: row.title, date: row.updated_at.slice(0, 10), boardVersion: row.updated_at,
    description: row.body.slice(0, 150) || row.title,
    ...(row.content_blocks ? { boardBlocks: JSON.parse(row.content_blocks) }
      : { paragraphs: row.body.split(/\n+/).filter(Boolean) }),
    images: row.image_key.startsWith("board-media/") ? [] : [cover], author: "대한재활",
  };
}

export async function publicGallery() {
  const { DB } = await portalEnv();
  const [{ results }, hidden, edits] = await Promise.all([
    DB.prepare("SELECT * FROM gallery_posts WHERE published=1 ORDER BY updated_at DESC").all(),
    hiddenBoardPaths(),
    importedBoardEdits(),
  ]);
  return [...results.map(galleryPage), ...galleryPosts.filter(({ path }) => !hidden.has(path))
    .map((post) => applyImportedBoardEdit(post, edits))]
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function getGalleryPost(id) {
  const { DB } = await portalEnv();
  const row = await DB.prepare("SELECT * FROM gallery_posts WHERE id=? AND published=1").bind(id).first();
  return row ? galleryPage(row) : null;
}
