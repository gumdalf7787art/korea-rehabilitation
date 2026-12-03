import { currentMember, portalEnv } from "../../../../../lib/portal";
import { approvalAccess, approvalIdPattern } from "../../../../../lib/internal-approvals";

export async function GET(_request, { params }) {
  const unavailable = () => new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
  const member = await currentMember();
  const { id } = await params;
  if (!member || !approvalIdPattern.test(id)) return unavailable();
  const { DB, FILES } = await portalEnv();
  if (!(await approvalAccess(DB, member)).visible) return unavailable();
  const file = await DB.prepare(`SELECT a.name,a.object_key FROM approval_attachments a
    JOIN approval_documents d ON d.id=a.document_id WHERE a.id=? AND d.deleted_at IS NULL`).bind(id).first();
  const object = file && await FILES.get(file.object_key);
  if (!object) return unavailable();
  const filename = encodeURIComponent(file.name).replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16));
  return new Response(object.body, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": "attachment; filename*=UTF-8''" + filename,
      "Content-Length": String(object.size),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
