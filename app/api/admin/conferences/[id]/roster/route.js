import {
  downloadWorkbook, workbookHeaders as headers, workbookKoreaDate as koreanDate, workbookText as text,
} from "../../../../../../lib/admin-workbook";
import { getConferenceRosterForExport, getManagedConference } from "../../../../../../lib/conference-management";
import { currentMember, portalEnv } from "../../../../../../lib/portal";

const statusNames = { registered: "등록 완료", waiting: "대기", cancelled: "취소" };
const columns = [
  ["접수번호", 10], ["성명", 15], ["의사면허번호", 15], ["소속", 25], ["휴대전화", 22],
  ["이메일", 30], ["등록 구분", 24], ["등록 상태", 14], ["등록비(원)", 14], ["납부 상태", 16],
  ["접수 일시", 21], ["입금 확인 일시", 21], ["출석 확인 일시", 21],
];

function workbookRow(row) {
  const payment = row.status !== "registered" ? "—"
    : row.fee <= 0 ? "납부 대상 아님" : row.paid_at ? "납부 완료" : "미납";
  return [
    row.ordinal, text(row.name), text(row.license), text(row.organization), text(row.phone), text(row.email),
    text(row.registration_category), text(statusNames[row.status]), { value: row.fee, format: "#,##0" }, text(payment),
    koreanDate(row.created_at), koreanDate(row.paid_at), koreanDate(row.attended_at),
  ];
}

export async function GET(request, { params }) {
  if ((await currentMember())?.role !== "staff") {
    return Response.json({ error: "명부를 내려받을 관리자 권한이 필요합니다." }, { status: 403, headers });
  }
  const view = new URL(request.url).searchParams.get("view");
  if (!["all","unpaid","attendance"].includes(view)) {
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
  if(view==="attendance") return downloadWorkbook({filename:conference.title+"_출결",fallback:"conference-attendance",sheet:"출결",
    columns:[["이름",16],["면허번호",18],["학술대회 이름",48],["입장시간",22],["퇴장시간",22]],
    rows:rows.filter(row=>row.status==="registered").map(row=>[text(row.name),text(row.license),text(conference.title),koreanDate(row.attended_at),koreanDate(row.departed_at)])});
  return downloadWorkbook({
    filename: `${Array.from(conference.title).slice(0, 75).join("")}_${sheet}_명부`,
    fallback: "conference-roster-" + view,
    sheet, columns, rows: rows.map(workbookRow),
  });
}
