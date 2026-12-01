import "server-only";
import { id, portalEnv } from "../../lib/portal";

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
