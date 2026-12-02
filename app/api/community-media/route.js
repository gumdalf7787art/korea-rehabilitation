import { boardImageLimit } from "../../../lib/board-posts";
import { uploadWritingImage } from "../../admin/site-image";

export function POST(request) {
  const board = new URL(request.url).searchParams.get("board") === "consult" ? "consult" : "qa";
  return uploadWritingImage(request, "community-media/", boardImageLimit, { memberUpload: true, board });
}
