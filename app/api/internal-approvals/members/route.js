import { currentMember, portalEnv } from "../../../../lib/portal";
import { approvalAccess } from "../../../../lib/internal-approvals";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request) {
  const member = await currentMember();
  const { DB } = await portalEnv();
  if (!(await approvalAccess(DB, member)).superadmin) {
    return Response.json({ error: "검색 권한이 없습니다." }, { status: 403, headers });
  }

  const query = request.nextUrl.searchParams.get("q")?.trim().slice(0, 50) || "";
  if (!query) return Response.json({ members: [], more: false }, { headers });

  const { results } = await DB.prepare(`SELECT id,name,nickname,username FROM members
    WHERE withdrawn_at IS NULL AND (instr(lower(name),lower(?1))>0 OR instr(lower(nickname),lower(?1))>0)
    ORDER BY CASE WHEN lower(name)=lower(?1) OR lower(nickname)=lower(?1) THEN 0 ELSE 1 END, name, username
    LIMIT 11`).bind(query).all();
  return Response.json({ members: results.slice(0, 10), more: results.length > 10 }, { headers });
}
