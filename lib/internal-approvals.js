import "server-only";

export const approvalPath = "/member?view=approvals";
export const approvalSearchPath = approvalPath + "&approvalTab=search";
export const approvalLimit = 8 * 1024 * 1024;
export const approvalStates = { pending: "결재 중", approved: "결재 완료", rejected: "반려" };
export const approvalIdPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

export async function approvalAccess(db, member) {
  if (!member) return { visible: false, superadmin: false, submit: false };
  const row = await db.prepare(`SELECT
    EXISTS(SELECT 1 FROM approval_superadmins WHERE member_id=?1) AS superadmin,
    EXISTS(SELECT 1 FROM approval_settings WHERE submitter_id=?1) AS submitter,
    EXISTS(SELECT 1 FROM approval_settings s,json_each(s.approvers_json) a
      WHERE json_extract(a.value,'$.memberId')=?1) AS assigned,
    EXISTS(SELECT 1 FROM approval_steps WHERE member_id=?1) AS participant,
    EXISTS(SELECT 1 FROM approval_documents WHERE author_id=?1) AS author`)
    .bind(member.id).first();
  const superadmin = member.role === "staff" && Boolean(row.superadmin);
  return { superadmin, submit: Boolean(row.submitter), visible: Boolean(superadmin || row.submitter || row.assigned || row.participant || row.author) };
}

export const approvalVisibility = `(?3=1 OR d.author_id=?2 OR EXISTS(
  SELECT 1 FROM approval_steps AS a WHERE a.document_id=d.id AND a.member_id=?2
))`;

export function readableApproval(db, id, memberId, superadmin) {
  return db.prepare(`SELECT d.* FROM approval_documents d WHERE d.id=?1 AND ${approvalVisibility}`)
    .bind(id, memberId, Number(superadmin)).first();
}

export async function approvalSettings(db) {
  const row = await db.prepare("SELECT submitter_id,submitter_label,approvers_json,revision FROM approval_settings WHERE id=1").first();
  return row && { ...row, approvers: JSON.parse(row.approvers_json) };
}
