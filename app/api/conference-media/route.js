import { conferenceImageLimit } from "../../../lib/conference-registration";
import { uploadWritingImage } from "../../admin/site-image";

export function POST(request) {
  return uploadWritingImage(request, "conference-media/", conferenceImageLimit);
}
