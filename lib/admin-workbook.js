import "server-only";
import writeExcelFile from "write-excel-file/node";

export const workbookHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

export const workbookText = (value) => value ? { type: String, value: String(value) } : null;

export function workbookKoreaDate(value) {
  const time = Date.parse(value);
  return Number.isFinite(time) ? { type: Date, value: new Date(time + 9 * 60 * 60 * 1000) } : null;
}

export async function downloadWorkbook({ filename, fallback, sheet, columns, rows }) {
  const name = Array.from(filename.replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ").trim()).slice(0, 100).join("");
  const encoded = encodeURIComponent(name + ".xlsx")
    .replace(/['()*]/g, (character) => "%" + character.charCodeAt(0).toString(16).toUpperCase());
  const heading = columns.map(([value]) => ({ value, fontWeight: "bold", textColor: "#FFFFFF", backgroundColor: "#122947" }));
  const workbook = await writeExcelFile([heading, ...rows], {
    sheet,
    columns: columns.map(([, width]) => ({ width })),
    stickyRowsCount: 1,
    dateFormat: "yyyy-mm-dd hh:mm",
  }).toBuffer();
  return new Response(workbook, {
    headers: {
      ...workbookHeaders,
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${fallback}.xlsx"; filename*=UTF-8''${encoded}`,
    },
  });
}
