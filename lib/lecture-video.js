export const lecturePartSize = 8 * 1024 * 1024;
export const lectureMaxSize = 4 * 1024 * 1024 * 1024;
export const lectureThumbnailPrefix = "/api/site-media/lecture/";
export const lectureUploadToken = /^[a-f0-9-]{36}$/;

export function lectureVideoKey(staffId, token) {
  return `lectures/admin/${staffId}/${token}.mp4`;
}

export function lectureConference(title) {
  const match = /^\[([^\]\r\n]+)\](?:\s*_\s*([A-Z])\s*룸\s*_\s*(.*))?/i.exec(title);
  if (!match?.[1].includes("학술대회")) return {};
  const conference = lectureConferenceName(match[1]);
  if (conference.length > 100) return {};
  const [, roomTitle, speaker] = /^(.*)\s+_\s+([^_]+)$/.exec(match[3] || "") ?? [];
  return { conference, room: match[2]?.toUpperCase(), topic: (roomTitle ?? match[3])?.trim(), speaker: speaker?.trim() };
}

export function lectureConferenceName(title) {
  return title.replace(/\s+/g, " ").replace(/\s*학술대회/, " 학술대회").trim();
}
