import { noticeImagePattern } from "@gumdalf7787art/website-writing-module/content";
import { currentMember, portalEnv } from "../../../../lib/portal";

const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const missing = () => new Response(null, { status: 404, headers });

export async function GET(_request, { params }) {
  const { key } = await params;
  if (!noticeImagePattern.test(key)) return missing();
  const { DB, FILES } = await portalEnv();
  const published = await DB.prepare(
    "SELECT 1 FROM conference_media m JOIN events e ON e.id=m.event_id WHERE m.image_key=? AND e.published=1 AND e.is_test=0 LIMIT 1",
  ).bind(key).first();
  if (!published && (await currentMember())?.role !== "staff") return missing();
  const object = await FILES.get("conference-media/" + key);
  if (!object) return missing();
  return new Response(object.body, { headers: { ...headers, "Content-Type": object.httpMetadata.contentType } });
}
