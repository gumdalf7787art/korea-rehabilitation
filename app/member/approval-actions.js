"use server";

import { redirect } from "next/navigation";
import { currentMember, fields, id, portalEnv, timestamp } from "../../lib/portal";
import { approvalAccess, approvalIdPattern, approvalLimit, approvalPath, approvalSettings, approvalSettingsPath } from "../../lib/internal-approvals";

const result = (error) => ({ error });
const allowedExtensions = /\.(pdf|docx?|xlsx?|pptx?|hwp[x]?|txt|csv|jpe?g|png|webp)$/i;
const details = (documentId) => approvalPath + "&document=" + documentId;
const submittedDetails = (documentId) => details(documentId) + "&approvalNote=submitted";

async function resolveAssignment(db, memberId, label) {
  if (!memberId || memberId.length > 100 || !label || label.length > 50) return null;
  const member = await db.prepare("SELECT id FROM members WHERE id=? AND withdrawn_at IS NULL")
    .bind(memberId).first();
  return member && { memberId: member.id, label };
}

export async function saveApprovalSubmitter(_state, form) {
  const member = await currentMember();
  const { DB } = await portalEnv();
  if (!(await approvalAccess(DB, member)).superadmin) return result("최고관리자만 상신 담당자를 설정할 수 있습니다.");
  const submitter = await resolveAssignment(DB, fields(form, "submitterId"), fields(form, "submitterLabel"));
  if (!submitter) return result("회원 검색 결과에서 상신 담당자를 선택하고 직책을 입력해 주세요.");
  const previous = fields(form, "revision");
  const saved = await DB.prepare(`INSERT INTO approval_submitter_settings(id,submitter_id,submitter_label,revision)
    SELECT 1,?1,?2,?3 WHERE (?4='' OR EXISTS(SELECT 1 FROM approval_submitter_settings WHERE id=1 AND revision=?4))
      AND NOT EXISTS(SELECT 1 FROM approval_line_settings l,json_each(l.approvers_json) a
        WHERE l.id=1 AND json_extract(a.value,'$.memberId')=?1)
    ON CONFLICT(id) DO UPDATE SET submitter_id=excluded.submitter_id,submitter_label=excluded.submitter_label,
      revision=excluded.revision WHERE approval_submitter_settings.revision=?4`)
    .bind(submitter.memberId, submitter.label, id(), previous).run();
  if (!saved.meta.changes) {
    const settings = await approvalSettings(DB);
    if (settings.approvers.some(({ memberId }) => memberId === submitter.memberId)) {
      return result("결재자로 지정된 회원은 상신 담당자로 지정할 수 없습니다.");
    }
    return result("상신 담당자 설정이 변경됐습니다. 화면을 새로고침해 주세요.");
  }
  redirect(approvalSettingsPath + "&approvalNote=submitter-saved");
}

export async function saveApprovalLine(_state, form) {
  const member = await currentMember();
  const { DB } = await portalEnv();
  if (!(await approvalAccess(DB, member)).superadmin) return result("최고관리자만 결재 라인을 설정할 수 있습니다.");
  const memberIds = form.getAll("approverId").map(String);
  const labels = form.getAll("approverLabel").map(String);
  if (!memberIds.length || memberIds.length > 12 || memberIds.length !== labels.length) return result("결재자를 1명 이상 지정해 주세요.");
  const approvers = await Promise.all(memberIds.map((memberId, index) => resolveAssignment(DB, memberId.trim(), labels[index].trim())));
  if (approvers.some((item) => !item)) return result("회원 검색 결과에서 결재자를 선택하고 직책을 입력해 주세요.");
  if (new Set(approvers.map((item) => item.memberId)).size !== approvers.length) {
    return result("각 결재자는 서로 다른 회원으로 지정해 주세요.");
  }
  const previous = fields(form, "revision");
  const saved = await DB.prepare(`INSERT INTO approval_line_settings(id,approvers_json,revision)
    SELECT 1,?1,?2 WHERE (?3='' OR EXISTS(SELECT 1 FROM approval_line_settings WHERE id=1 AND revision=?3))
      AND NOT EXISTS(SELECT 1 FROM approval_submitter_settings s,json_each(?1) a
        WHERE s.id=1 AND s.submitter_id=json_extract(a.value,'$.memberId'))
    ON CONFLICT(id) DO UPDATE SET approvers_json=excluded.approvers_json,revision=excluded.revision
      WHERE approval_line_settings.revision=?3`)
    .bind(JSON.stringify(approvers), id(), previous).run();
  if (!saved.meta.changes) {
    const settings = await approvalSettings(DB);
    if (approvers.some(({ memberId }) => memberId === settings.submitter_id)) {
      return result("상신 담당자로 지정된 회원은 결재자로 지정할 수 없습니다.");
    }
    return result("결재 라인 설정이 변경됐습니다. 화면을 새로고침해 주세요.");
  }
  redirect(approvalSettingsPath + "&approvalNote=line-saved");
}

export async function submitApproval(_state, form) {
  const member = await currentMember();
  const { DB, FILES } = await portalEnv();
  const settings = await approvalSettings(DB);
  if (!member || settings.submitter_id !== member.id) return result("지정된 상신 담당자만 결재 문서를 올릴 수 있습니다.");
  const documentId = fields(form, "documentId");
  const title = fields(form, "title");
  const body = fields(form, "body");
  if (!approvalIdPattern.test(documentId) || !title || title.length > 180 || !body || body.length > 12000) {
    return result("문서 제목과 내용을 확인해 주세요.");
  }
  const duplicate = await DB.prepare("SELECT author_id FROM approval_documents WHERE id=?").bind(documentId).first();
  if (duplicate?.author_id === member.id) redirect(submittedDetails(documentId));
  if (duplicate) return result("상신 화면을 다시 열어 주세요.");
  const files = form.getAll("attachments").filter((file) => file && typeof file === "object" && file.size > 0);
  if (files.length > 5 || files.reduce((sum, file) => sum + file.size, 0) > approvalLimit
    || files.some((file) => file.name.length > 180 || !allowedExtensions.test(file.name) || /[\u0000-\u001f\u007f]/.test(file.name))) {
    return result("첨부는 문서 또는 이미지 최대 5개, 합계 8MB까지 가능합니다.");
  }
  if (!settings.approvers.length) {
    return { error: "지정된 결재자가 없어 문서를 올리지 못했습니다. 결재 라인을 설정한 뒤 다시 눌러 주세요.", needsLine: true };
  }
  const reviewers = await Promise.all(settings.approvers.map(async (role) => ({
    ...role,
    member: await DB.prepare("SELECT name FROM members WHERE id=? AND withdrawn_at IS NULL").bind(role.memberId).first(),
  })));
  if (reviewers.some(({ member: reviewer }) => !reviewer)) {
    return { error: "현재 승인할 수 없는 결재자가 있습니다. 결재 라인 설정을 확인해 주세요.", needsLine: true };
  }
  const uploads = [];
  try {
    for (const file of files) {
      const attachment = id(), key = `internal-approvals/${documentId}/${attachment}`;
      uploads.push({ attachment, key, name: file.name, size: file.size });
      await FILES.put(key, await file.arrayBuffer());
    }
    await DB.batch([
      DB.prepare(`INSERT INTO approval_documents(id, author_id, author_label, author_name, title, body, submitted_at)
        SELECT ?,s.submitter_id,s.submitter_label,?,?,?,? FROM approval_submitter_settings s JOIN approval_line_settings l USING(id)
        WHERE s.id=1 AND s.revision=? AND l.revision=? AND s.submitter_id=?`)
        .bind(documentId, member.name, title, body, timestamp(), settings.submitter_revision, settings.line_revision, member.id),
      ...reviewers.map(({ memberId, label, member: reviewer }, i) =>
        DB.prepare("INSERT INTO approval_steps(document_id,position,member_id,role_label,member_name) VALUES(?,?,?,?,?)")
          .bind(documentId, i + 1, memberId, label, reviewer.name)),
      ...uploads.map(({ attachment, key, name, size }) =>
        DB.prepare("INSERT INTO approval_attachments(id,document_id,name,object_key,size) VALUES(?,?,?,?,?)")
          .bind(attachment, documentId, name, key, size)),
    ]);
  } catch (error) {
    console.error("Approval submission failed", error);
    const existing = await DB.prepare("SELECT author_id FROM approval_documents WHERE id=?").bind(documentId).first().catch(() => undefined);
    if (existing !== undefined && uploads.length) {
      const objects = await DB.prepare("SELECT object_key FROM approval_attachments WHERE document_id=?").bind(documentId).all().catch(() => null);
      if (objects) {
        const referenced = new Set(objects.results.map(({ object_key }) => object_key));
        const unused = uploads.map(({ key }) => key).filter((key) => !referenced.has(key));
        if (unused.length) await FILES.delete(unused).catch(() => {});
      }
    }
    if (existing?.author_id === member.id) redirect(submittedDetails(documentId));
    return result("상신하지 못했습니다. 결재 라인과 첨부 파일을 확인한 뒤 다시 시도해 주세요.");
  }
  redirect(submittedDetails(documentId));
}

export async function decideApproval(documentId, _state, form) {
  const member = await currentMember();
  const operation = fields(form, "operation");
  const note = fields(form, "decisionNote");
  if (!member || !approvalIdPattern.test(documentId) || !["approved", "rejected"].includes(operation)) {
    return result("결재 요청을 확인해 주세요.");
  }
  if (note.length > 2000 || (operation === "rejected" && !note)) return result("반려할 때는 사유를 입력해 주세요.");
  const { DB } = await portalEnv();
  const change = await DB.prepare(`UPDATE approval_steps SET status=?3,note=?4,decided_at=?5
    WHERE document_id=?1 AND member_id=?2 AND status='pending'
      AND EXISTS(SELECT 1 FROM approval_documents WHERE id=?1 AND status='pending')`)
    .bind(documentId, member.id, operation, note, timestamp()).run();
  if (!change.meta.changes) return result("이미 처리했거나 현재 결재할 수 없는 문서입니다.");
  redirect(details(documentId) + "&approvalNote=decided");
}
