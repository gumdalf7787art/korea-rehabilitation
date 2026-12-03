import { currentMember, id, portalEnv } from "../../../../../lib/portal";
import { handoutCategories, handoutFileLimit, readHandoutEvent } from "../../../../../lib/conference-handouts";

const fail = (error, status = 400) => Response.json({ error }, { status });

export async function POST(request, { params }) {
  const url = new URL(request.url);
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite ? fetchSite !== "same-origin" : request.headers.get("origin") !== url.origin) return fail("관리 화면을 새로 열어 주세요.", 403);
  if ((await currentMember())?.role !== "staff") return fail("관리자 로그인이 필요합니다.", 403);
  const { slug } = await params;
  const { DB, FILES } = await portalEnv();
  if (!await readHandoutEvent(DB, slug, true)) return fail("학술대회를 찾을 수 없습니다.", 404);

  const category = url.searchParams.get("category");
  const title = url.searchParams.get("title")?.trim();
  const description = url.searchParams.get("description")?.trim() || "";
  const position = Number(url.searchParams.get("position"));
  const length = Number(request.headers.get("content-length"));
  if (!title || title.length > 150 || !Object.hasOwn(handoutCategories, category) || description.length > 1500
    || !Number.isInteger(position) || position < 0 || position > 9999) return fail("자료 제목과 구분을 확인해 주세요.");
  if (!length || length > handoutFileLimit) return fail("PDF 파일 크기를 확인해 주세요. 한 파일에 최대 85MB까지 올릴 수 있습니다.", 413);

  const fileId = id();
  const key = `conference-handouts/${slug}/${fileId}.pdf`;
  const fileName = `${title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-")}.pdf`;
  try {
    const bytes = await request.arrayBuffer();
    if (bytes.byteLength !== length || new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") return fail("PDF 형식의 파일을 선택해 주세요.");
    await FILES.put(key, bytes, { httpMetadata: { contentType: "application/pdf" } });
    await DB.prepare(`INSERT INTO conference_handout_files(id,event_slug,category,title,description,file_name,object_key,byte_size,position)
      VALUES(?,?,?,?,?,?,?,?,?)`).bind(fileId, slug, category, title, description, fileName, key, length, position).run();
    return Response.json({ saved: true });
  } catch (error) {
    console.error("Conference handout upload failed", error);
    const saved = await DB.prepare("SELECT id FROM conference_handout_files WHERE id=?").bind(fileId).first().catch(() => undefined);
    if (saved) return Response.json({ saved: true });
    if (saved === null) await FILES.delete(key).catch(() => {});
    return fail("자료 저장을 완료하지 못했습니다. 잠시 후 다시 시도해 주세요.", 503);
  }
}
