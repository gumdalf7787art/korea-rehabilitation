import { currentMember, portalEnv, timestamp } from "../../../../../lib/portal";
import { bannerVisibility } from "../../../../../lib/site-management";
import { lectureThumbnailPrefix, lectureUploadToken } from "../../../../../lib/lecture-video";

export async function GET(_request, { params }) {
  const { group, id } = await params;
  const { DB, FILES } = await portalEnv();
  let row;
  if (group === "banner") {
    row = await DB.prepare(`SELECT image_key FROM site_banners WHERE ${bannerVisibility} AND id=?2`)
      .bind(timestamp(), id).first();
  } else if (group === "banner-preview" && (await currentMember())?.role === "staff") {
    row = await DB.prepare("SELECT image_key FROM site_banners WHERE id=?").bind(id).first();
  } else if (group === "gallery") {
    row = await DB.prepare("SELECT image_key,published FROM gallery_posts WHERE id=?").bind(id).first();
    if (row && !row.published && (await currentMember())?.role !== "staff") row = null;
  } else if (group === "lecture" && lectureUploadToken.test(id)) {
    const lecture = await DB.prepare("SELECT f.hidden FROM lecture_video_cards c JOIN files f ON f.id=c.file_id WHERE c.thumbnail=? AND f.kind='lecture'")
      .bind(lectureThumbnailPrefix + id).first();
    if (lecture && (!lecture.hidden || (await currentMember())?.role === "staff")) row = { image_key: "site-management/lecture/" + id };
  }
  const object = row?.image_key && await FILES.get(row.image_key);
  if (!object) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(object.body, {
    headers: {
      "Content-Type": object.httpMetadata.contentType,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
    },
  });
}
