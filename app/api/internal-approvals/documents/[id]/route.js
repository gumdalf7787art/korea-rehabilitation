import { currentMember, portalEnv, timestamp } from "../../../../../lib/portal";
import { approvalAccess, approvalIdPattern, canManageApproval } from "../../../../../lib/internal-approvals";

const headers = { "Cache-Control": "private, no-store" };
const failure = (error, status) => Response.json({ error }, { status, headers });

export async function DELETE(request, { params }) {
  const fetchSite = request.headers.get("sec-fetch-site");
  const sameOrigin = fetchSite ? fetchSite === "same-origin" : request.headers.get("origin") === new URL(request.url).origin;
  if (!sameOrigin) {
    return failure("내부 결재 화면을 새로 열어 주세요.", 403);
  }

  try {
    const member = await currentMember();
    if (!member) return failure("로그인 세션이 만료됐습니다. 다시 로그인한 뒤 시도해 주세요.", 401);
    const { id } = await params;
    const unavailable = () => failure("문서를 찾을 수 없거나 삭제 권한이 없습니다.", 404);
    if (!approvalIdPattern.test(id)) return unavailable();

    const { DB } = await portalEnv();
    const access = await approvalAccess(DB, member);
    if (!access.visible) return unavailable();
    const document = await DB.prepare("SELECT author_id,deleted_at FROM approval_documents WHERE id=?").bind(id).first();
    if (!document || !canManageApproval(access, member, document)) return unavailable();

    if (!document.deleted_at) {
      await DB.prepare("UPDATE approval_documents SET deleted_at=? WHERE id=? AND deleted_at IS NULL").bind(timestamp(), id).run();
    }
    return new Response(null, { status: 204, headers });
  } catch (error) {
    console.error("Approval document deletion failed", error);
    return failure("삭제 결과를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.", 503);
  }
}
