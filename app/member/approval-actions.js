"use server";

import { redirect } from "next/navigation";
import { currentMember, fields, id, portalEnv, timestamp } from "../../lib/portal";
import { approvalAccess, approvalIdPattern, approvalLimit, approvalPath, approvalSettings, approvalSettingsPath, approvalTeamMembers, canManageApproval } from "../../lib/internal-approvals";

const result = (error) => ({ error });
const allowedExtensions = /\.(pdf|docx?|xlsx?|pptx?|hwp[x]?|txt|csv|jpe?g|png|webp)$/i;
const details = (documentId) => approvalPath + "&document=" + documentId;
const submittedDetails = (documentId) => details(documentId) + "&approvalNote=submitted";
const listDestination = (href) => typeof href === "string" && (href === approvalPath || href.startsWith(approvalPath + "&")) ? href : approvalPath;

export async function saveApprovalTeam(_state, form) {
  const member = await currentMember();
  const { DB } = await portalEnv();
  if (!(await approvalAccess(DB, member)).superadmin) return result("최고관리자만 총무팀 권한을 설정할 수 있습니다.");
  const memberIds = new Set(form.getAll("teamMember").map(String));
  const reviewerIds = new Set(form.getAll("reviewer").map(String));
  const submitterId = fields(form, "submitterId") || null;
  if ((submitterId && !memberIds.has(submitterId)) || [...reviewerIds].some((memberId) => !memberIds.has(memberId))) {
    return result("총무팀 명단에서 상신 담당자와 결재권자를 선택해 주세요.");
  }
  const roles = [...memberIds].map((memberId) => ({ memberId, reviewer: Number(reviewerIds.has(memberId)) }));
  const active = await approvalTeamMembers(DB, roles);
  if (active.length !== roles.length) return result("현재 활동 중인 회원을 선택해 주세요.");

  const saved = await DB.prepare("UPDATE approval_team_settings SET submitter_id=?,members_json=?,revision=? WHERE id=1 AND revision=?")
    .bind(submitterId, JSON.stringify(roles), id(), fields(form, "revision")).run();
  if (!saved.meta.changes) return result("권한 설정이 변경됐습니다. 화면을 새로고침해 주세요.");
  redirect(approvalSettingsPath + "&approvalNote=team-saved");
}

export async function submitApproval(_state, form) {
  const member = await currentMember();
  const { DB, FILES } = await portalEnv();
  const settings = await approvalSettings(DB);
  if (!member || settings.submitterId !== member.id) return result("지정된 상신 담당자만 문서를 올릴 수 있습니다.");
  const documentId = fields(form, "documentId");
  const title = fields(form, "title");
  const body = fields(form, "body");
  const kind = fields(form, "documentKind");
  if (!approvalIdPattern.test(documentId) || !title || title.length > 180 || !body || body.length > 12000) {
    return result("문서 제목과 내용을 확인해 주세요.");
  }
  const duplicate = await DB.prepare("SELECT author_id FROM approval_documents WHERE id=?").bind(documentId).first();
  if (duplicate?.author_id === member.id) redirect(submittedDetails(documentId));
  if (duplicate) return result("상신 화면을 다시 열어 주세요.");
  if (!["review", "shared"].includes(kind)) return result("문서 유형을 선택해 주세요.");
  const files = form.getAll("attachments").filter((file) => file && typeof file === "object" && file.size > 0);
  if (files.length > 5 || files.reduce((sum, file) => sum + file.size, 0) > approvalLimit
    || files.some((file) => file.name.length > 180 || !allowedExtensions.test(file.name) || /[\u0000-\u001f\u007f]/.test(file.name))) {
    return result("첨부는 문서 또는 이미지 최대 5개, 합계 8MB까지 가능합니다.");
  }
  const reviewers = kind === "review" ? await approvalTeamMembers(DB, settings.members.filter((role) => role.reviewer)) : [];
  if (kind === "review" && !reviewers.length) return result("결재 문서를 올리려면 총무팀 권한 설정에서 결재권자를 지정해 주세요.");
  const uploads = [];
  try {
    for (const file of files) {
      const attachment = id(), key = `internal-approvals/${documentId}/${attachment}`;
      uploads.push({ attachment, key, name: file.name, size: file.size });
      await FILES.put(key, await file.arrayBuffer());
    }
    const [saved] = await DB.batch([
      DB.prepare(`INSERT INTO approval_documents(id, author_id, author_label, author_name, title, body, submitted_at)
        SELECT ?,submitter_id,'상신 담당자',?,?,?,? FROM approval_team_settings WHERE id=1 AND revision=? AND submitter_id=?`)
        .bind(documentId, member.name, title, body, timestamp(), settings.revision, member.id),
      ...reviewers.map((reviewer, i) =>
        DB.prepare("INSERT INTO approval_steps(document_id,position,member_id,role_label,member_name) VALUES(?,?,?,?,?)")
          .bind(documentId, i + 1, reviewer.id, "결재권자", reviewer.name)),
      ...uploads.map(({ attachment, key, name, size }) =>
        DB.prepare("INSERT INTO approval_attachments(id,document_id,name,object_key,size) VALUES(?,?,?,?,?)")
          .bind(attachment, documentId, name, key, size)),
    ]);
    if (!saved.meta.changes) return result("권한 설정이 변경됐습니다. 다시 시도해 주세요.");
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
    return result("문서를 올리지 못했습니다. 첨부 파일을 확인한 뒤 다시 시도해 주세요.");
  }
  redirect(submittedDetails(documentId));
}

export async function decideApproval(documentId, backHref, _state, form) {
  const member = await currentMember();
  const operation = fields(form, "operation");
  const note = fields(form, "decisionNote");
  if (!member || !approvalIdPattern.test(documentId) || !["approved", "rejected"].includes(operation)) {
    return result("결재 요청을 확인해 주세요.");
  }
  if (fields(form, "myStep") !== "confirmed") return result("본인의 결재 항목을 체크해 주세요.");
  if (note.length > 2000 || (operation === "rejected" && !note)) return result("반려할 때는 사유를 입력해 주세요.");
  const { DB } = await portalEnv();
  const change = await DB.prepare(`UPDATE approval_steps SET status=?3,note=?4,decided_at=?5
    WHERE document_id=?1 AND member_id=?2 AND status='pending'
      AND EXISTS(SELECT 1 FROM approval_documents WHERE id=?1 AND status='pending' AND deleted_at IS NULL)
      AND EXISTS(SELECT 1 FROM approval_team_settings s,json_each(s.members_json) a WHERE s.id=1
        AND json_extract(a.value,'$.memberId')=?2 AND json_extract(a.value,'$.reviewer')=1)`)
    .bind(documentId, member.id, operation, note, timestamp()).run();
  if (!change.meta.changes) return result("이미 처리했거나 현재 결재할 수 없는 문서입니다.");
  redirect(listDestination(backHref) + "&document=" + documentId + "&approvalNote=" + (operation === "rejected" ? "rejected" : "decided"));
}

async function manageableDocument(documentId) {
  const member = await currentMember();
  if (!member || !approvalIdPattern.test(documentId)) return null;
  const { DB } = await portalEnv();
  const access = await approvalAccess(DB, member);
  if (!access.visible) return null;
  const doc = await DB.prepare("SELECT author_id,title,body FROM approval_documents WHERE id=? AND deleted_at IS NULL").bind(documentId).first();
  return doc && canManageApproval(access, member, doc) ? { DB, doc } : null;
}

export async function editApproval(documentId, backHref, originalTitle, originalBody, _state, form) {
  const target = await manageableDocument(documentId);
  if (!target) return result("이 문서를 수정할 수 없습니다.");
  const title = fields(form, "title"), body = fields(form, "body");
  if (!title || !body || title.length > Math.max(180, target.doc.title.length) || body.length > Math.max(12000, target.doc.body.length)) {
    return result("문서 제목과 내용을 확인해 주세요.");
  }
  const changed = await target.DB.prepare(`UPDATE approval_documents SET title=?,body=?
    WHERE id=? AND deleted_at IS NULL AND title=? AND body=?`)
    .bind(title, body, documentId, originalTitle, originalBody).run();
  if (!changed.meta.changes) return result("문서가 변경됐습니다. 화면을 새로 열어 다시 시도해 주세요.");
  redirect(listDestination(backHref) + "&document=" + documentId + "&approvalNote=edited");
}

export async function deleteApproval(documentId, backHref) {
  const target = await manageableDocument(documentId);
  if (!target) return result("이 문서를 삭제할 수 없습니다.");
  const changed = await target.DB.prepare("UPDATE approval_documents SET deleted_at=? WHERE id=? AND deleted_at IS NULL")
    .bind(timestamp(), documentId).run();
  if (!changed.meta.changes) return result("문서를 찾을 수 없습니다.");
  redirect(listDestination(backHref) + "&approvalNote=deleted");
}
