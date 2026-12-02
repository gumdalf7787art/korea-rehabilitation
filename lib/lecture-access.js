import { qualified } from "./portal";

export function canOpenFile(file, member) {
  if (member?.role === "staff") return true;
  if (file.hidden) return false;
  if (file.access === "public") return true;
  return file.conferenceReplay ? Boolean(member?.dues_paid_this_year) : qualified(member);
}
