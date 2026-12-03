import { currentMember } from "../../../../../lib/portal";

const quickInquiryUrl =
  "https://obiz.kbstar.com/quics?QSL=F&cc=b028364%3Ab028702&page=C025255";
const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  if ((await currentMember())?.role !== "staff") {
    return Response.json({ error: "관리자 권한이 필요합니다." }, { status: 403, headers });
  }

  try {
    const response = await fetch(quickInquiryUrl, {
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
    });
    const isHtml = response.headers.get("content-type")?.includes("text/html");
    const html = response.ok && isHtml ? await response.text() : "";
    const formRecognized = html.includes("빠른조회") &&
      html.includes("계좌비밀번호") &&
      (html.includes("빠른조회용ID") || html.includes("사업자번호"));

    return Response.json({
      checkedAt: new Date().toISOString(),
      bankStatus: response.status,
      formRecognized,
      scope: "public-form",
    }, { status: formRecognized ? 200 : 502, headers });
  } catch (error) {
    const timeout = error?.name === "TimeoutError" || error?.name === "AbortError";
    return Response.json({
      checkedAt: new Date().toISOString(),
      scope: "public-form",
      error: timeout ? "국민은행 응답 시간이 초과됐습니다." : "국민은행 조회 화면에 연결하지 못했습니다.",
    }, { status: timeout ? 504 : 502, headers });
  }
}
