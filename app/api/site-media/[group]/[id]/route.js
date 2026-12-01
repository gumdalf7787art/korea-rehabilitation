import { currentMember, portalEnv, timestamp } from "../../../../../lib/portal";
import { bannerVisibility } from "../../../../../lib/site-management";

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
    row = await DB.prepare("SELECT image_key FROM gallery_posts WHERE published=1 AND id=?").bind(id).first();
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
