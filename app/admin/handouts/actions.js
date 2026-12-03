"use server";

import { redirect } from "next/navigation";
import { fields, portalEnv, requireStaff } from "../../../lib/portal";
import { handoutDownloadName, handoutSeasons, handoutSlug, readHandoutEvent } from "../../../lib/conference-handouts";
import { handoutAdminUrl } from "../management-url";

export async function createHandoutEvent(_state, form) {
  await requireStaff();
  const title = fields(form, "title");
  const yearText = fields(form, "year");
  const year = Number(yearText);
  const season = fields(form, "season");
  const slug = fields(form, "slug").toLowerCase() || `${year}-${season}`;
  const date = fields(form, "date");
  if (!title || title.length > 150 || !/^20\d{2}$/.test(yearText) || !Object.hasOwn(handoutSeasons, season)
    || slug.length > 70 || !handoutSlug.test(slug) || (date && !new RegExp(`^${year}-\\d{2}-\\d{2}$`).test(date))) {
    return { error: "행사명, 연도, 구분과 주소를 확인해 주세요. 개최일은 행사 연도와 같아야 합니다." };
  }
  const { DB } = await portalEnv();
  const saved = await DB.prepare(`INSERT INTO conference_handout_events(slug,title,year,season,event_date)
    VALUES(?,?,?,?,?) ON CONFLICT(slug) DO NOTHING`).bind(slug, title, year, season, date || null).run();
  if (!saved.meta.changes) return { error: "이미 사용 중인 주소입니다. 행사 주소를 다르게 입력해 주세요." };
  redirect(handoutAdminUrl({ handout: slug }));
}

export async function setHandoutPublication(form) {
  await requireStaff();
  const { DB } = await portalEnv();
  const slug = fields(form, "event");
  const event = await readHandoutEvent(DB, slug, true);
  if (!event) redirect(handoutAdminUrl());
  const publish = fields(form, "publish") === "1";
  const result = await DB.prepare(`UPDATE conference_handout_events SET published=?1 WHERE slug=?2 AND (?1=0 OR EXISTS (
    SELECT 1 FROM conference_handout_files WHERE event_slug=?2))`).bind(Number(publish), slug).run();
  redirect(handoutAdminUrl({ handout: slug, ...(!result.meta.changes && { notice: "empty" }) }));
}

export async function editHandoutFile(slug, fileId, originalTitle, originalPosition, _state, form) {
  await requireStaff();
  const title = fields(form, "title");
  const positionText = fields(form, "position");
  const position = Number(positionText);
  if (!handoutSlug.test(slug) || !handoutSlug.test(fileId) || !title || title.length > 150 || !/^\d{1,4}$/.test(positionText)) {
    return { error: "파일 제목과 0~9999 사이의 표시 순서를 확인해 주세요." };
  }

  try {
    const { DB } = await portalEnv();
    const saved = await DB.prepare(`UPDATE conference_handout_files SET title=?1,position=?2,
      file_name=CASE WHEN title=?1 THEN file_name ELSE ?3 END
      WHERE id=?4 AND event_slug=?5 AND title=?6 AND position=?7`)
      .bind(title, position, handoutDownloadName(title), fileId, slug, originalTitle, originalPosition).run();
    if (!saved.meta.changes) {
      const unchanged = await DB.prepare("SELECT 1 FROM conference_handout_files WHERE id=? AND event_slug=? AND title=? AND position=?")
        .bind(fileId, slug, title, position).first();
      if (!unchanged) return { error: "파일이 변경됐습니다. 목록을 새로 열고 다시 시도해 주세요." };
    }
    return { saved: true };
  } catch (error) {
    console.error("Handout metadata update failed", error);
    return { error: "파일 정보를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요." };
  }
}

export async function deleteHandoutFile(slug, fileId) {
  await requireStaff();
  if (!handoutSlug.test(slug) || !handoutSlug.test(fileId)) return { error: "삭제할 파일 정보를 확인해 주세요." };

  try {
    const { DB, FILES } = await portalEnv();
    const deleted = await DB.prepare("DELETE FROM conference_handout_files WHERE id=? AND event_slug=? RETURNING object_key")
      .bind(fileId, slug).first();
    if (deleted) {
      try {
        await FILES.delete(deleted.object_key);
      } catch (error) {
        console.error("Handout storage cleanup failed", deleted.object_key, error);
        return { saved: true, cleanupPending: true };
      }
    }
    return { saved: true };
  } catch (error) {
    console.error("Handout record deletion failed", error);
    return { error: "삭제 결과를 확인하지 못했습니다. 다시 시도해 주세요." };
  }
}
