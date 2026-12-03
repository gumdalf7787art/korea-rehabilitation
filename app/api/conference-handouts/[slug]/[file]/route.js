import { portalEnv } from "../../../../../lib/portal";
import { handoutSlug } from "../../../../../lib/conference-handouts";

async function download({ params }, count) {
  const { slug, file } = await params;
  if (!handoutSlug.test(slug) || !handoutSlug.test(file)) return new Response(null, { status: 404 });
  const { DB, FILES } = await portalEnv();
  const record = await DB.prepare(`SELECT f.id,f.file_name,f.object_key FROM conference_handout_files f
    JOIN conference_handout_events e ON e.slug=f.event_slug WHERE f.id=? AND f.event_slug=? AND e.published=1`)
    .bind(file, slug).first();
  if (!record) return new Response(null, { status: 404 });
  const object = await (count ? FILES.get(record.object_key) : FILES.head(record.object_key));
  if (!object) return new Response(null, { status: 404 });
  if (count) await DB.prepare("UPDATE conference_handout_files SET downloads=downloads+1 WHERE id=?").bind(record.id).run();
  const filename = encodeURIComponent(record.file_name).replace(/['()*]/g, (part) => "%" + part.charCodeAt(0).toString(16));
  return new Response(count ? object.body : null, { headers: {
    "Content-Type": "application/pdf",
    "Content-Disposition": `attachment; filename*=UTF-8''${filename}`,
    "Content-Length": String(object.size),
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  } });
}

export const GET = (_request, context) => download(context, true);
export const HEAD = (_request, context) => download(context, false);
