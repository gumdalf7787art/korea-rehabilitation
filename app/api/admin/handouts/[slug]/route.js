import { currentMember, id, portalEnv } from "../../../../../lib/portal";
import { handoutCategories, handoutFileLimit, handoutPartSize, handoutSlug, readHandoutEvent } from "../../../../../lib/conference-handouts";

const fail = (error, status = 400) => Response.json({ error }, { status });
const badUpload = () => fail("PDF 파일 또는 업로드 정보를 확인해 주세요.");
const partLimit = handoutFileLimit / handoutPartSize;
const uploadToken = /^[a-f0-9-]{36}$/;

async function readUploadBody(request, limit) {
  const length = Number(request.headers.get("content-length"));
  if (!Number.isInteger(length) || length < 1 || length > limit) return null;
  const bytes = await request.arrayBuffer();
  return bytes.byteLength === length ? bytes : null;
}

function fileDetails(value) {
  if (!value || typeof value.title !== "string" || typeof value.description !== "string") return null;
  const { category } = value;
  const title = value.title.trim(), description = value.description.trim(), position = Number(value.position);
  if (!title || title.length > 150 || !Object.hasOwn(handoutCategories, category) || description.length > 1500
    || !Number.isInteger(position) || position < 0 || position > 9999) return null;
  return { title, description, category, position };
}

export async function POST(request, { params }) {
  const url = new URL(request.url);
  const query = url.searchParams;
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite ? fetchSite !== "same-origin" : request.headers.get("origin") !== url.origin) return fail("관리 화면을 새로 열어 주세요.", 403);
  const member = await currentMember();
  if (member?.role !== "staff") return fail("관리자 로그인이 필요합니다.", 403);
  const { slug } = await params;
  const { DB, FILES } = await portalEnv();
  const action = query.get("action");
  const keyFor = (token) => `conference-handouts/${slug}/uploads/${member.id}/${token}.pdf`;
  const readFile = (fileId) => DB.prepare("SELECT object_key FROM conference_handout_files WHERE id=? AND event_slug=?")
    .bind(fileId, slug).first();

  try {
    if (action === "start") {
      if (!await readHandoutEvent(DB, slug, true)) return fail("학술대회를 찾을 수 없습니다.", 404);
      const size = Number(query.get("size"));
      if (!Number.isInteger(size) || size < 5 || size > handoutFileLimit) return fail("PDF 파일은 최대 1GB까지 올릴 수 있습니다.", 413);
      const replacement = query.get("replace") || "";
      const original = replacement && await readFile(replacement);
      if (replacement && (!handoutSlug.test(replacement) || !original)) return fail("교체할 자료를 찾을 수 없습니다.", 404);
      const token = id();
      const upload = await FILES.createMultipartUpload(keyFor(token), {
        httpMetadata: { contentType: "application/pdf" },
        customMetadata: { size: String(size), replacement, previousKey: original?.object_key || "" },
      });
      return Response.json({ token, uploadId: upload.uploadId });
    }

    const token = query.get("token");
    const uploadId = query.get("uploadId");
    if (!handoutSlug.test(slug) || !uploadToken.test(token) || !uploadId || uploadId.length > 2048) return badUpload();
    const key = keyFor(token);
    const upload = FILES.resumeMultipartUpload(key, uploadId);

    if (action === "part") {
      const part = Number(query.get("part"));
      if (!Number.isInteger(part) || part < 1 || part > partLimit) return badUpload();
      const bytes = await readUploadBody(request, handoutPartSize);
      if (!bytes || (part === 1 && new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-")) {
        return fail("PDF 형식의 파일을 선택해 주세요.");
      }
      return Response.json(await upload.uploadPart(part, bytes));
    }
    if (action === "abort") {
      await upload.abort();
      return Response.json({ ok: true });
    }
    if (action !== "complete") return badUpload();

    const bytes = await readUploadBody(request, 32 * 1024);
    if (!bytes) return badUpload();
    const data = JSON.parse(new TextDecoder().decode(bytes));
    const parts = data?.parts;
    if (!Array.isArray(parts) || !parts.length || parts.length > partLimit || parts.some((part, index) =>
      part?.partNumber !== index + 1 || typeof part.etag !== "string" || !part.etag || part.etag.length > 256)) return badUpload();

    const object = await FILES.head(key) ?? await upload.complete(parts);
    const { size, replacement, previousKey } = object.customMetadata;
    if (object.size !== Number(size) || parts.length !== Math.ceil(object.size / handoutPartSize)) {
      await FILES.delete(key);
      return badUpload();
    }

    if (replacement) {
      const saved = await DB.prepare(`UPDATE conference_handout_files SET object_key=?,byte_size=?
        WHERE id=? AND event_slug=? AND object_key=?`).bind(key, object.size, replacement, slug, previousKey).run();
      if (!saved.meta.changes && (await readFile(replacement))?.object_key !== key) {
        return fail("다른 관리자가 먼저 교체했습니다. 자료 목록을 새로 열어 확인해 주세요.", 409);
      }
    } else {
      const meta = fileDetails(data.details);
      if (!meta) return fail("자료 제목과 구분을 확인해 주세요.");
      const fileName = `${meta.title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-")}.pdf`;
      await DB.prepare(`INSERT INTO conference_handout_files(id,event_slug,category,title,description,file_name,object_key,byte_size,position)
        VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING`)
        .bind(token, slug, meta.category, meta.title, meta.description, fileName, key, object.size, meta.position).run();
    }
    return Response.json({ saved: true });
  } catch (error) {
    console.error("Conference handout upload failed", action, error);
    return fail("PDF 전송을 완료하지 못했습니다. 잠시 후 다시 시도해 주세요.", 503);
  }
}
