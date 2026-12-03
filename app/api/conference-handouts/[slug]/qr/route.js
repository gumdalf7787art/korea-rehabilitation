import QRCode from "qrcode";
import { portalEnv } from "../../../../../lib/portal";
import { readHandoutEvent } from "../../../../../lib/conference-handouts";
import { conferenceHandoutsPage } from "../../../../../lib/site";

export async function GET(request, { params }) {
  const { slug } = await params;
  const { DB } = await portalEnv();
  if (!await readHandoutEvent(DB, slug)) return new Response(null, { status: 404 });
  const url = new URL(`${conferenceHandoutsPage.path}/${slug}`, request.url);
  const png = new URL(request.url).searchParams.get("format") === "png";
  const options = { margin: 4, errorCorrectionLevel: "Q" };
  const content = png ? await QRCode.toBuffer(url.href, { ...options, width: 2400 })
    : await QRCode.toString(url.href, { ...options, type: "svg", width: 1024 });
  return new Response(content, { headers: {
    "Content-Type": png ? "image/png" : "image/svg+xml; charset=utf-8",
    "Content-Disposition": `${png ? "attachment" : "inline"}; filename="conference-handouts-${slug}-qr.${png ? "png" : "svg"}"`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  } });
}
