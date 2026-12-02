import { noticeImagePattern } from "@gumdalf7787art/website-writing-module/content";
import { currentMember, portalEnv } from "../../../../lib/portal";

const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const missing = () => new Response(null, { status: 404, headers });

export async function GET(_request, { params }) {
  const { key } = await params;
  if (!noticeImagePattern.test(key)) return missing();
  const { DB, FILES } = await portalEnv();
  const publicPhoto = await DB.prepare(
    `SELECT 1 FROM board_post_media m
     WHERE m.image_key=? AND (
       (m.board IN ('notices','insurance') AND EXISTS (
         SELECT 1 FROM articles a WHERE a.id=m.post_id AND a.published=1
         AND a.section=CASE WHEN m.board='notices' THEN 'news' ELSE 'insurance' END
       )) OR (m.board='gallery' AND EXISTS (
         SELECT 1 FROM gallery_posts g WHERE g.id=m.post_id AND g.published=1
       )) OR (m.board IN ('lecture','files') AND EXISTS (
         SELECT 1 FROM resource_board_posts r WHERE r.id=m.post_id AND r.board=m.board AND r.published=1
       ))
     ) LIMIT 1`
  ).bind(key).first();
  if (!publicPhoto && (await currentMember())?.role !== "staff") return missing();
  const object = await FILES.get("board-media/" + key);
  if (!object) return missing();
  return new Response(object.body, { headers: { ...headers, "Content-Type": object.httpMetadata.contentType } });
}
