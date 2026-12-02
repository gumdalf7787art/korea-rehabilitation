import writeExcelFile from "write-excel-file/node";
import { getConferenceRosterForExport, getManagedConference } from "../../../../../../lib/conference-management";
import { currentMember, portalEnv } from "../../../../../../lib/portal";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
const statusNames = { registered: "등록 완료", waiting: "대기", cancelled: "취소" };
const columns = [
  ["접수번호", 10], ["성명", 15], ["의사면허번호", 15], ["소속", 25], ["휴대전화", 22],
  ["이메일", 30], ["등록 구분", 24], ["등록 상태", 14], ["등록비(원)", 14], ["납부 상태", 16],
  ["접수 일시", 21], ["입금 확인 일시", 21], ["출석 확인 일시", 21],
];

const text = (value) => value ? { type: String, value: String(value) } : null;
function koreanDate(value) {
  const time = Date.parse(value);
  return Number.isFinite(time) ? { type: Date, value: new Date(time + 9 * 60 * 60 * 1000) } : null;
}

function workbookRow(row) {
  const payment = row.status !== "registered" ? "—"
    : row.fee <= 0 ? "납부 대상 아님" : row.paid_at ? "납부 완료" : "미납";
  return [
    row.ordinal, text(row.name), text(row.license), text(row.organization), text(row.phone), text(row.email),
    text(row.registration_category), text(statusNames[row.status]), { value: row.fee, format: "#,##0" }, text(payment),
    koreanDate(row.created_at), koreanDate(row.paid_at), koreanDate(row.attended_at),
  ];
}

function attachmentName(title, sheet, view) {
  const safeTitle = Array.from(title.replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ").trim()).slice(0, 75).join("");
  const filename = `${safeTitle || "학술대회"}_${sheet}_명부.xlsx`;
  const encoded = encodeURIComponent(filename)
    .replace(/['()*]/g, (character) => "%" + character.charCodeAt(0).toString(16).toUpperCase());
  return `attachment; filename="conference-roster-${view}.xlsx"; filename*=UTF-8''${encoded}`;
}

export async function GET(request, { params }) {
  if ((await currentMember())?.role !== "staff") {
    return Response.json({ error: "명부를 내려받을 관리자 권한이 필요합니다." }, { status: 403, headers });
  }
  const view = new URL(request.url).searchParams.get("view");
  if (view !== "all" && view !== "unpaid") {
    return Response.json({ error: "내려받을 명부 종류를 확인해 주세요." }, { status: 400, headers });
  }
  const { id } = await params;
  const { DB } = await portalEnv();
  const conference = await getManagedConference(DB, id);
  if (!conference) {
    return Response.json({ error: "해당 학술대회를 찾을 수 없습니다." }, { status: 404, headers });
  }
  const unpaid = view === "unpaid";
  const sheet = unpaid ? "미납 신청" : "전체 신청";
  const rows = await getConferenceRosterForExport(DB, conference.id, unpaid);
  const heading = columns.map(([value]) => ({ value, fontWeight: "bold", textColor: "#FFFFFF", backgroundColor: "#122947" }));
  const workbook = await writeExcelFile([heading, ...rows.map(workbookRow)], {
    sheet,
    columns: columns.map(([, width]) => ({ width })),
    stickyRowsCount: 1,
    dateFormat: "yyyy-mm-dd hh:mm",
  }).toBuffer();
  return new Response(workbook, {
    headers: {
      ...headers,
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": attachmentName(conference.title, sheet, view),
    },
  });
}
