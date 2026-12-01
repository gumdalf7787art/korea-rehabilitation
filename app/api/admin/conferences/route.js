import { currentMember, portalEnv } from "../../../../lib/portal";
import { saveConference } from "../../../../lib/conference-editor";

const submissionLimit = 1024 * 1024;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const eventKey = /^[A-Za-z0-9_-]{1,120}$/;
const failure = (error, status) => Response.json({ error }, { status });

export async function POST(request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return failure("학술대회 관리 화면을 새로 열어 주세요.", 403);
  }
  try {
    const member = await currentMember();
    if (!member) return failure("로그인 상태가 만료됐습니다. 다시 로그인한 뒤 저장해 주세요.", 401);
    if (member.role !== "staff") return failure("학술대회를 등록할 관리자 권한이 필요합니다.", 403);

    const tooLong = () => failure("행사 내용이 너무 깁니다. 본문을 조금 줄인 뒤 다시 저장해 주세요.", 413);
    if (Number(request.headers.get("content-length")) > submissionLimit) return tooLong();
    const body = await request.text();
    if (new TextEncoder().encode(body).byteLength > submissionLimit) return tooLong();
    let payload;
    try {
      payload = JSON.parse(body);
    } catch {
      return failure("전송된 내용을 읽지 못했습니다. 다시 저장해 주세요.", 400);
    }
    if (!payload || Array.isArray(payload) || typeof payload !== "object" ||
        Object.values(payload).some((value) => typeof value !== "string") ||
        !["new", "copy", "edit"].includes(payload.mode) ||
        !(payload.mode === "edit" ? eventKey.test(payload.event_id || "") : uuid.test(payload.request_id || ""))) {
      return failure("행사 등록 정보를 확인해 주세요.", 400);
    }
    const { DB, FILES } = await portalEnv();
    const result = await saveConference(new Map(Object.entries(payload)), DB, FILES);
    return Response.json(result, { status: result.saved ? 200 : 422 });
  } catch (error) {
    console.error("Conference save failed", error?.name, error?.message);
    return failure("서버에서 학술대회를 저장하지 못했습니다. 잠시 후 다시 저장해 주세요.", 503);
  }
}
