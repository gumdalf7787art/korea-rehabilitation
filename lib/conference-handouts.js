import "server-only";

export const handoutSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const handoutSeasons = { spring: "춘계", fall: "추계", other: "별도 학술대회" };
export const handoutCategories = {
  complete: "통합 자료", a: "A룸", b: "B룸", required: "필수강의", extra: "별도 자료",
};
export const handoutPartSize = 8 * 1024 * 1024;
export const handoutFileLimit = 1024 * 1024 * 1024;

export const handoutDownloadName = (title) => `${title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-")}.pdf`;

export const formatHandoutSize = (size) => size >= 1024 * 1024
  ? `${(size / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(size / 1024)} KB`;

export async function listHandoutEvents(db, includeDrafts = false) {
  const { results } = await db.prepare(`
    SELECT e.*, (SELECT COUNT(*) FROM conference_handout_files f WHERE f.event_slug=e.slug) AS file_count
    FROM conference_handout_events e WHERE (?=1 OR e.published=1)
    ORDER BY e.year DESC, e.event_date DESC, e.slug`).bind(Number(includeDrafts)).all();
  return results;
}

export async function readHandoutEvent(db, slug, includeDrafts = false) {
  if (typeof slug !== "string" || slug.length > 70 || !handoutSlug.test(slug)) return null;
  return db.prepare("SELECT * FROM conference_handout_events WHERE slug=? AND (?=1 OR published=1)")
    .bind(slug, Number(includeDrafts)).first();
}

export async function listHandoutFiles(db, slug, includeCounts = false) {
  const { results } = await db.prepare(`
    SELECT id, category, title, description, byte_size, position ${includeCounts ? ", downloads" : ""}
    FROM conference_handout_files WHERE event_slug=? ORDER BY position, title`).bind(slug).all();
  return results;
}
