import "server-only";

export const approvalPath = "/member?view=approvals";
export const approvalSearchPath = approvalPath + "&approvalTab=search";
export const approvalSettingsPath = approvalPath + "&approvalTab=line";
export const approvalLimit = 8 * 1024 * 1024;
export const approvalStates = { shared: "공유 문서", pending: "결재 중", approved: "결재 완료", rejected: "반려" };
export const approvalIdPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

export function canManageApproval(access, member, document) {
  return access.superadmin || (access.visible && document.author_id === member.id);
}

export async function approvalAccess(db, member) {
  if (!member) return { visible: false, superadmin: false, submit: false, review: false };
  const row = await db.prepare(`SELECT
    EXISTS(SELECT 1 FROM approval_superadmins WHERE member_id=?1) AS superadmin,
    EXISTS(SELECT 1 FROM approval_team_settings WHERE id=1 AND submitter_id=?1) AS submitter,
    (SELECT json_extract(a.value,'$.reviewer') FROM approval_team_settings s,json_each(s.members_json) a
      WHERE s.id=1 AND json_extract(a.value,'$.memberId')=?1) AS reviewer`)
    .bind(member.id).first();
  const superadmin = member.role === "staff" && Boolean(row.superadmin);
  const visible = superadmin || row.reviewer !== null;
  return { superadmin, visible, submit: visible && Boolean(row.submitter), review: row.reviewer === 1 };
}

export async function approvalSettings(db) {
  const row = await db.prepare("SELECT submitter_id,members_json,revision FROM approval_team_settings WHERE id=1").first();
  const members = JSON.parse(row.members_json);
  return { submitterId: row.submitter_id, revision: row.revision, members };
}

export async function approvalTeamMembers(db, roles) {
  const { results } = await db.prepare(`SELECT m.id,m.name,m.nickname,m.username,json_extract(a.value,'$.reviewer') AS reviewer
    FROM json_each(?) a JOIN members m ON m.id=json_extract(a.value,'$.memberId')
    WHERE m.withdrawn_at IS NULL ORDER BY CAST(a.key AS INTEGER)`).bind(JSON.stringify(roles)).all();
  return results;
}
