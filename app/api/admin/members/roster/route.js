import { downloadWorkbook, workbookHeaders, workbookKoreaDate, workbookText } from "../../../../../lib/admin-workbook";
import { getMemberRoster, memberReportYear, memberRosterColumns } from "../../../../../lib/member-management";
import { currentMember, portalEnv } from "../../../../../lib/portal";

export async function GET(request) {
  if ((await currentMember())?.role !== "staff") {
    return Response.json({ error: "회원 명부를 내려받을 관리자 권한이 필요합니다." }, { status: 403, headers: workbookHeaders });
  }
  const params = new URL(request.url).searchParams;
  const list = params.get("list");
  if (list !== "all" && list !== "paid") {
    return Response.json({ error: "내려받을 명부 종류를 확인해 주세요." }, { status: 400, headers: workbookHeaders });
  }
  const year = memberReportYear(params.get("year"));
  const { DB } = await portalEnv();
  const roster = await getMemberRoster(DB, { year, paidOnly: list === "paid" });
  const columns = memberRosterColumns(year);
  const sheet = list === "paid" ? `${year}년 연회비 납부 회원` : "전체 회원";
  return downloadWorkbook({
    filename: `${sheet} 명부`,
    fallback: list === "paid" ? `paid-members-${year}` : "all-members",
    sheet,
    columns: columns.map(([, label, width]) => [label, width]),
    rows: roster.map((member) => columns.map(([key, , , type]) => {
      const value = member[key];
      if (type === "date") return workbookKoreaDate(value);
      if (type === "money") return value == null ? null : { value, format: "#,##0" };
      return workbookText(value);
    })),
  });
}
