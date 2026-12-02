import { noticeImagePattern } from "@gumdalf7787art/website-writing-module/content";
import { currentMember, portalEnv } from "../../../../lib/portal";

const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const missing = () => new Response(null, { status: 404, headers });

export async function GET(_request, { params }) {
  const { key } = await params;
  if (!noticeImagePattern.test(key)) return missing();
  const { DB, FILES } = await portalEnv();
  const member = await currentMember();
  if (member?.role !== "staff") {
    const access = await DB.prepare(
      `SELECT max(p.board='consult') AS legal, max(p.board='consult' AND p.author_id=?1) AS legal_owner,
       max(p.board='qa' AND p.published=1) AS public_qa
       FROM community_board_media m JOIN community_board_posts p ON p.id=m.post_id WHERE m.image_key=?2`
    ).bind(member?.id ?? null, key).first();
    if (access.legal) {
      if (!access.legal_owner) return missing();
    } else if (!access.public_qa) {
      if (!member) return missing();
      const image = await FILES.head("community-media/" + key);
      if (image?.customMetadata?.owner !== member.id) return missing();
    }
  }
  const image = await FILES.get("community-media/" + key);
  if (!image) return missing();
  return new Response(image.body, { headers: { ...headers, "Content-Type": image.httpMetadata.contentType } });
}
