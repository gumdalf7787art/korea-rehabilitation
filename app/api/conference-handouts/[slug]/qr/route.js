import QRCode from "qrcode";
import { portalEnv } from "../../../../../lib/portal";
import { readHandoutEvent } from "../../../../../lib/conference-handouts";
import { conferenceHandoutsPage } from "../../../../../lib/site";

export async function GET(request, { params }) {
  const { slug } = await params;
  const { DB } = await portalEnv();
  if (!await readHandoutEvent(DB, slug)) return new Response(null, { status: 404 });
  const url = new URL(`${conferenceHandoutsPage.path}/${slug}`, request.url);
  const svg = await QRCode.toString(url.href, { type: "svg", width: 512, margin: 4, errorCorrectionLevel: "M" });
  return new Response(svg, { headers: {
    "Content-Type": "image/svg+xml; charset=utf-8",
    "Content-Disposition": `inline; filename="conference-handouts-${slug}-qr.svg"`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  } });
}
