import { currentMember, id, portalEnv } from "../../../lib/portal";
import { conferenceImageLimit } from "../../../lib/conference-registration";
import { siteImageType } from "../../admin/site-image";

const extensions = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function POST(request) {
  if ((await currentMember())?.role !== "staff" || request.headers.get("origin") !== new URL(request.url).origin) {
    return Response.json({ error: "이미지를 올릴 권한이 없습니다." }, { status: 403 });
  }
  const size = Number(request.headers.get("content-length"));
  if (size > conferenceImageLimit || !request.body) {
    return Response.json({ error: "5MB 이하의 이미지를 올려 주세요." }, { status: 413 });
  }
  const reader = request.body.getReader();
  const chunks = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    if (received > conferenceImageLimit) {
      await reader.cancel();
      return Response.json({ error: "5MB 이하의 이미지를 올려 주세요." }, { status: 413 });
    }
    chunks.push(value);
  }
  const body = await new Blob(chunks).arrayBuffer();
  const contentType = siteImageType(body);
  if (!contentType) return Response.json({ error: "JPG, PNG, WebP 이미지만 올릴 수 있습니다." }, { status: 415 });
  const key = id() + "." + extensions[contentType];
  const { FILES } = await portalEnv();
  await FILES.put("conference-media/" + key, body, { httpMetadata: { contentType } });
  return Response.json({ key });
}
