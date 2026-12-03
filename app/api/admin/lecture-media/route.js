import { currentMember, id, portalEnv } from "../../../../lib/portal";
import { lectureMaxSize, lecturePartSize, lectureUploadToken, lectureVideoKey } from "../../../../lib/lecture-video";

const failure = (message, status = 400) => Response.json({ error: message }, { status });
const badUpload = () => failure("영상 파일 또는 업로드 정보를 확인해 주세요.");

async function readBody(request, limit) {
  if (!request.body || Number(request.headers.get("content-length")) > limit) return null;
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return size ? new Blob(chunks) : null;
}

export async function POST(request) {
  const url = new URL(request.url);
  const staff = await currentMember();
  const fetchSite = request.headers.get("sec-fetch-site");
  const sameOrigin = fetchSite ? fetchSite === "same-origin" : request.headers.get("origin") === url.origin;
  if (staff?.role !== "staff" || !sameOrigin) {
    return failure("영상을 올릴 권한이 없습니다.", 403);
  }
  const action = url.searchParams.get("action");
  const { FILES } = await portalEnv();
  try {
    if (action === "start") {
      const size = Number(url.searchParams.get("size"));
      const duration = Number(url.searchParams.get("duration"));
      if (!Number.isInteger(size) || size < 12 || size > lectureMaxSize
        || !Number.isInteger(duration) || duration < 1 || duration > 86400) return badUpload();
      const token = id();
      const upload = await FILES.createMultipartUpload(lectureVideoKey(staff.id, token), {
        httpMetadata: { contentType: "video/mp4" },
        customMetadata: { size: String(size), duration: String(duration) },
      });
      return Response.json({ token, uploadId: upload.uploadId });
    }
    const token = url.searchParams.get("token");
    const uploadId = url.searchParams.get("uploadId");
    if (!lectureUploadToken.test(token) || !uploadId || uploadId.length > 2048) return badUpload();
    const key = lectureVideoKey(staff.id, token);
    const upload = FILES.resumeMultipartUpload(key, uploadId);
    if (action === "part") {
      const part = Number(url.searchParams.get("part"));
      if (!Number.isInteger(part) || part < 1 || part > lectureMaxSize / lecturePartSize) return badUpload();
      const body = await readBody(request, lecturePartSize);
      if (!body || (part === 1 && (body.size < 12 || await body.slice(4, 8).text() !== "ftyp"))) return badUpload();
      return Response.json(await upload.uploadPart(part, body));
    }
    if (action === "complete") {
      const body = await readBody(request, 256 * 1024);
      if (!body) return badUpload();
      const parts = await body.text().then(JSON.parse).catch(() => null);
      if (!Array.isArray(parts) || !parts.length || parts.length > lectureMaxSize / lecturePartSize
        || parts.some((part, i) => part?.partNumber !== i + 1 || typeof part.etag !== "string"
          || !part.etag || part.etag.length > 256)) return badUpload();
      const completed = await FILES.head(key) ?? await upload.complete(parts);
      if (completed.size !== Number(completed.customMetadata?.size)) {
        await FILES.delete(key);
        return badUpload();
      }
      return Response.json({ token });
    }
    if (action === "abort") {
      await upload.abort();
      return Response.json({ ok: true });
    }
    return badUpload();
  } catch (error) {
    console.error("Lecture upload failed", action, error);
    return failure("영상 전송에 실패했습니다. 다시 시도해 주세요.", 503);
  }
}
