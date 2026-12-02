import "server-only";
import { currentMember, id, portalEnv } from "../../lib/portal";

const extensions = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function uploadWritingImage(request, prefix, limit, { memberUpload = false, board } = {}) {
  const member = await currentMember();
  if ((!memberUpload && member?.role !== "staff") || !member || request.headers.get("origin") !== new URL(request.url).origin) {
    return Response.json({ error: "이미지를 올릴 권한이 없습니다." }, { status: 403 });
  }
  const tooLarge = () => Response.json({ error: `${limit / (1024 * 1024)}MB 이하의 이미지를 올려 주세요.` }, { status: 413 });
  if (Number(request.headers.get("content-length")) > limit || !request.body) return tooLarge();
  const reader = request.body.getReader();
  const chunks = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    if (received > limit) {
      await reader.cancel();
      return tooLarge();
    }
    chunks.push(value);
  }
  const body = await new Blob(chunks).arrayBuffer();
  const contentType = siteImageType(body);
  if (!contentType) return Response.json({ error: "JPG, PNG, WebP 이미지만 올려 주세요." }, { status: 415 });
  const key = id() + "." + extensions[contentType];
  const { FILES } = await portalEnv();
  await FILES.put(prefix + key, body, {
    httpMetadata: { contentType },
    ...(memberUpload ? { customMetadata: { owner: member.id, ...(board && { board }) } } : {}),
  });
  return Response.json({ key });
}

export async function saveSiteImage(file, group) {
  if (!file || typeof file === "string" || !file.size) return null;
  if (file.size > 2 * 1024 * 1024) throw new Error("Invalid size");
  const body = await file.arrayBuffer();
  const contentType = siteImageType(body);
  if (!contentType) throw new Error("Invalid image");
  const { FILES } = await portalEnv();
  const key = "site-management/" + group + "/" + id();
  await FILES.put(key, body, { httpMetadata: { contentType } });
  return key;
}

export function siteImageType(body) {
  const head = new Uint8Array(body, 0, Math.min(body.byteLength, 12));
  const ascii = String.fromCharCode(...head);
  return ascii.startsWith("\x89PNG\r\n\x1a\n") ? "image/png"
    : head[0] === 255 && head[1] === 216 && head[2] === 255 ? "image/jpeg"
    : ascii.startsWith("RIFF") && ascii.slice(8) === "WEBP" ? "image/webp"
    : "";
}
