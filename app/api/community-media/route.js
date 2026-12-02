import { boardImageLimit } from "../../../lib/board-posts";
import { uploadWritingImage } from "../../admin/site-image";

export function POST(request) {
  return uploadWritingImage(request, "community-media/", boardImageLimit, { memberUpload: true });
}
