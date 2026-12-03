"use server";

import { redirect } from "next/navigation";
import { currentMember, fields, id, portalEnv, timestamp } from "../../lib/portal";
import { approvalAccess, approvalIdPattern, approvalLimit, approvalPath, approvalSettings } from "../../lib/internal-approvals";

const result = (error) => ({ error });
const allowedExtensions = /\.(pdf|docx?|xlsx?|pptx?|hwp[x]?|txt|csv|jpe?g|png|webp)$/i;
const details = (documentId) => approvalPath + "&document=" + documentId;

async function resolveAssignment(db, username, label) {
  if (!/^[a-z][a-z0-9_]{3,23}$/i.test(username) || !label || label.length > 50) return null;
  const member = await db.prepare("SELECT id FROM members WHERE username=? COLLATE NOCASE AND withdrawn_at IS NULL")
    .bind(username).first();
  return member && { memberId: member.id, label };
}

export async function saveApprovalLine(_state, form) {
  const member = await currentMember();
  const { DB } = await portalEnv();
  if (!(await approvalAccess(DB, member)).superadmin) return result("최고관리자만 결재선을 설정할 수 있습니다.");
  const names = form.getAll("approverUsername").map(String);
  const labels = form.getAll("approverLabel").map(String);
  if (!names.length || names.length > 12 || names.length !== labels.length) return result("결재자를 1명 이상 지정해 주세요.");
  const [submitter, ...approvers] = await Promise.all([
    resolveAssignment(DB, fields(form, "submitterUsername"), fields(form, "submitterLabel")),
    ...names.map((username, index) => resolveAssignment(DB, username.trim(), labels[index].trim())),
  ]);
  if (!submitter || approvers.some((item) => !item)) return result("등록된 회원 아이디와 직책을 확인해 주세요.");
  if (new Set([submitter.memberId, ...approvers.map((item) => item.memberId)]).size !== approvers.length + 1) {
    return result("상신 담당자와 각 결재자는 서로 다른 회원으로 지정해 주세요.");
  }
  const previous = fields(form, "revision");
  const saved = await DB.prepare(`INSERT INTO approval_settings(id,submitter_id,submitter_label,approvers_json,revision)
    SELECT 1,?,?,?,? WHERE ?='' OR EXISTS(SELECT 1 FROM approval_settings WHERE id=1 AND revision=?)
    ON CONFLICT(id) DO UPDATE SET submitter_id=excluded.submitter_id,submitter_label=excluded.submitter_label,
      approvers_json=excluded.approvers_json,revision=excluded.revision WHERE approval_settings.revision=?`)
    .bind(submitter.memberId, submitter.label, JSON.stringify(approvers), id(), previous, previous, previous).run();
  if (!saved.meta.changes) return result("다른 설정이 먼저 저장됐습니다. 화면을 새로고침해 주세요.");
  redirect(approvalPath + "&approvalNote=line-saved");
}

export async function submitApproval(_state, form) {
  const member = await currentMember();
  const { DB, FILES } = await portalEnv();
  const settings = await approvalSettings(DB);
  if (!member || settings?.submitter_id !== member.id) return result("지정된 상신 담당자만 결재 문서를 올릴 수 있습니다.");
  const documentId = fields(form, "documentId");
  const title = fields(form, "title");
  const body = fields(form, "body");
  if (!approvalIdPattern.test(documentId) || !title || title.length > 180 || !body || body.length > 12000) {
    return result("문서 제목과 내용을 확인해 주세요.");
  }
  const duplicate = await DB.prepare("SELECT author_id FROM approval_documents WHERE id=?").bind(documentId).first();
  if (duplicate?.author_id === member.id) redirect(details(documentId));
  if (duplicate) return result("상신 화면을 다시 열어 주세요.");
  const files = form.getAll("attachments").filter((file) => file && typeof file === "object" && file.size > 0);
  if (files.length > 5 || files.reduce((sum, file) => sum + file.size, 0) > approvalLimit
    || files.some((file) => file.name.length > 180 || !allowedExtensions.test(file.name) || /[\u0000-\u001f\u007f]/.test(file.name))) {
    return result("첨부는 문서 또는 이미지 최대 5개, 합계 8MB까지 가능합니다.");
  }
  if (!settings.approvers.length) return result("결재선을 먼저 설정해 주세요.");
  const reviewers = await Promise.all(settings.approvers.map(async (role) => ({
    ...role,
    member: await DB.prepare("SELECT name FROM members WHERE id=? AND withdrawn_at IS NULL").bind(role.memberId).first(),
  })));
  if (reviewers.some(({ member: reviewer }) => !reviewer)) return result("현재 승인할 수 없는 결재자가 있습니다. 결재선 설정을 확인해 주세요.");
  const uploads = [];
  try {
    for (const file of files) {
      const attachment = id(), key = `internal-approvals/${documentId}/${attachment}`;
      uploads.push({ attachment, key, name: file.name, size: file.size });
      await FILES.put(key, await file.arrayBuffer());
    }
    await DB.batch([
      DB.prepare(`INSERT INTO approval_documents(id, author_id, author_label, author_name, title, body, submitted_at)
        SELECT ?,submitter_id,submitter_label,?,?,?,? FROM approval_settings WHERE id=1 AND revision=? AND submitter_id=?`)
        .bind(documentId, member.name, title, body, timestamp(), settings.revision, member.id),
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
    if (existing?.author_id === member.id) redirect(details(documentId));
    return result("상신하지 못했습니다. 결재선과 첨부 파일을 확인한 뒤 다시 시도해 주세요.");
  }
  redirect(details(documentId) + "&approvalNote=submitted");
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
      AND EXISTS(SELECT 1 FROM approval_documents WHERE id=?1 AND status='pending')
      AND position=(SELECT MIN(position) FROM approval_steps WHERE document_id=?1 AND status='pending')`)
    .bind(documentId, member.id, operation, note, timestamp()).run();
  if (!change.meta.changes) return result("아직 결재 순서가 아니거나 이미 처리한 문서입니다.");
  redirect(details(documentId) + "&approvalNote=decided");
}
