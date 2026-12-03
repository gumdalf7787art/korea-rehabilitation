import "server-only";
import legacy from "./legacy.json";
import { lectureConference, lectureConferenceName } from "./lecture-video";

export const lectureRecords = `SELECT f.id,f.object_key,f.name,f.topic,f.speaker,f.hidden,f.created_at,
  c.thumbnail,c.duration_seconds FROM lecture_video_cards c JOIN files f ON f.id=c.file_id WHERE f.kind='lecture'`;

export async function lectureConferences(db) {
  const [{ results: events }, { results: lectures }] = await Promise.all([
    db.prepare("SELECT title,starts_at FROM events WHERE is_test=0").all(),
    db.prepare("SELECT DISTINCT f.name FROM files f JOIN lecture_video_cards c ON c.file_id=f.id").all(),
  ]);
  const date = (event) => event.date || event.title.match(/(?:19|20)\d{2}/)?.[0] || "";
  const names = [...events.map((e) => ({ title: e.title, date: e.starts_at })), ...legacy.events]
    .sort((a, b) => date(b).localeCompare(date(a))).map((e) => lectureConferenceName(e.title));
  names.push(...lectures.map(({ name }) => lectureConference(name).conference));
  return [...new Set(names.filter((name) => name && name.includes("학술대회") && name.length <= 100 && !/[\[\]]/.test(name)))];
}
