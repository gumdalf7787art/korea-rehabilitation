"use server";

import { currentMember, fields, portalEnv, timestamp } from "../../lib/portal";
import { lectureConferences, lectureRecords } from "../../lib/lecture-management";
import { lectureThumbnailPrefix, lectureUploadToken, lectureVideoKey } from "../../lib/lecture-video";
import { saveSiteImage } from "./site-image";

function thumbnailKey(url) {
  if (!url?.startsWith(lectureThumbnailPrefix)) return null;
  const token = url.slice(lectureThumbnailPrefix.length);
  return lectureUploadToken.test(token) ? "site-management/lecture/" + token : null;
}

async function removeMedia(bucket, keys) {
  const objects = keys.filter(Boolean);
  if (!objects.length) return false;
  try {
    await bucket.delete(objects);
    return false;
  } catch (error) {
    console.error("Lecture media cleanup failed", objects, error);
    return true;
  }
}

export async function saveLecture(lectureId, form) {
  const staff = await currentMember();
  if (staff?.role !== "staff") return { error: "관리자만 학술동영상을 등록하거나 수정할 수 있습니다." };
  const { DB, FILES } = await portalEnv();
  const token = fields(form, "videoToken");
  const conference = fields(form, "conference");
  const room = fields(form, "room");
  const topic = fields(form, "topic");
  const speaker = fields(form, "speaker");
  if (!topic || topic.length > 180 || !speaker || speaker.length > 80 || /[\r\n]/.test(topic + speaker)
    || !["A", "B"].includes(room) || !(await lectureConferences(DB)).includes(conference)) {
    return { error: "학술대회, 강의실, 강의 제목과 강사명을 확인해 주세요." };
  }
  if ((!lectureId || token) && !lectureUploadToken.test(token)) return { error: "MP4 영상을 선택해 주세요." };
  const id = lectureId || "lecture-" + token;
  const old = await DB.prepare(lectureRecords + " AND f.id=?").bind(id).first();
  if (lectureId && !old) return { error: "이 영상을 찾을 수 없습니다." };
  if (!lectureId && old) return { ok: true };
  const objectKey = token ? lectureVideoKey(staff.id, token) : null;
  const video = objectKey && await FILES.head(objectKey);
  const duration = video && Number(video.customMetadata?.duration);
  if (objectKey && (!video || video.size !== Number(video.customMetadata?.size) || !Number.isInteger(duration) || duration < 1)) {
    return { error: "영상 업로드가 완료되지 않았습니다. 다시 시도해 주세요." };
  }
  if (objectKey && objectKey !== old?.object_key && await DB.prepare("SELECT id FROM files WHERE object_key=?").bind(objectKey).first()) {
    return { error: "이미 등록된 영상입니다. 파일을 다시 선택해 주세요." };
  }
  let image;
  try {
    image = await saveSiteImage(form.get("thumbnail"), "lecture");
  } catch {
    return { error: "썸네일은 2MB 이하의 JPG, PNG 또는 WebP 이미지로 올려 주세요." };
  }
  if (!old && !image) return { error: "썸네일 이미지를 선택해 주세요." };
  const thumbnail = image ? lectureThumbnailPrefix + image.split("/").at(-1) : null;
  const name = `[${conference.replace(" 학술대회", "학술대회")}] _ ${room}룸 _ ${topic} _ ${speaker}`;
  try {
    if (old) {
      const [result] = await DB.batch([
        DB.prepare("UPDATE lecture_video_cards SET thumbnail=coalesce(?,thumbnail),duration_seconds=coalesce(?,duration_seconds) WHERE file_id=? AND thumbnail=? AND EXISTS(SELECT 1 FROM files WHERE id=? AND object_key=? AND name=?)")
          .bind(thumbnail, duration || null, id, old.thumbnail, id, old.object_key, old.name),
        DB.prepare("UPDATE files SET name=?,topic=?,speaker=?,object_key=coalesce(?,object_key),mime='video/mp4',access='member' WHERE id=? AND changes()>0")
          .bind(name, topic, speaker, objectKey, id),
      ]);
      if (!result.meta.changes) {
        await removeMedia(FILES, [image]);
        return { error: "다른 변경이 반영되었습니다. 편집 화면을 다시 열어 주세요." };
      }
    } else {
      await DB.batch([
        DB.prepare("INSERT INTO files(id,object_key,name,topic,speaker,access,kind,mime,created_at) VALUES(?,?,?,?,?,'member','lecture','video/mp4',?)")
          .bind(id, objectKey, name, topic, speaker, timestamp()),
        DB.prepare("INSERT INTO lecture_video_cards(file_id,thumbnail,duration_seconds) VALUES(?,?,?)").bind(id, thumbnail, duration),
      ]);
    }
  } catch (error) {
    console.error("Lecture save failed", error);
    const current = await DB.prepare(lectureRecords + " AND f.id=?").bind(id).first().catch(() => undefined);
    if (current !== undefined && current?.thumbnail !== thumbnail) await removeMedia(FILES, [image]);
    return { error: "저장 결과를 확인하지 못했습니다. 목록을 확인하거나 다시 저장해 주세요." };
  }
  const cleanupPending = await removeMedia(FILES, [
    old && objectKey && objectKey !== old.object_key ? old.object_key : null, image && thumbnailKey(old?.thumbnail),
  ]);
  return { ok: true, cleanupPending };
}

export async function changeLecture(id, operation) {
  if ((await currentMember())?.role !== "staff") return { error: "관리자만 학술동영상을 관리할 수 있습니다." };
  if (!["hide", "publish", "delete"].includes(operation)) return { error: "변경 항목을 확인해 주세요." };
  const { DB, FILES } = await portalEnv();
  const old = await DB.prepare(lectureRecords + " AND f.id=?").bind(id).first();
  if (!old) return operation === "delete" ? { ok: true } : { error: "이 영상을 찾을 수 없습니다." };
  if (operation !== "delete") {
    await DB.prepare("UPDATE files SET hidden=? WHERE id=?").bind(Number(operation === "hide"), id).run();
    return { ok: true };
  }
  const result = await DB.prepare("DELETE FROM files WHERE id=? AND object_key=? AND EXISTS(SELECT 1 FROM lecture_video_cards WHERE file_id=? AND thumbnail=?)")
    .bind(id, old.object_key, id, old.thumbnail).run();
  if (!result.meta.changes) return { error: "다른 변경이 반영되었습니다. 목록을 새로고침해 주세요." };
  return { ok: true, cleanupPending: await removeMedia(FILES, [old.object_key, thumbnailKey(old.thumbnail)]) };
}
