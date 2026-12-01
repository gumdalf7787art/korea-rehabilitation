import { currentMember, portalEnv } from "../../../../../../lib/portal";
import { getEventPayment } from "../../../../../../lib/event-payment";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};

export async function GET(_request, { params }) {
  const { kind, id } = await params;
  const member = ["dues", "event"].includes(kind) ? await currentMember() : null;
  if (!member) return new Response(null, { status: 404, headers });

  const { DB, FILES } = await portalEnv();
  const payment = kind === "dues"
    ? await DB.prepare("SELECT is_test FROM dues WHERE id=? AND member_id=? AND paid_at IS NOT NULL").bind(id, member.id).first()
    : await getEventPayment(DB, id, member.id);
  if (!payment) return new Response(null, { status: 404, headers });

  const seal = await FILES.get(payment.is_test ? "private/brand/kpa-seal-test.png" : "private/brand/kpa-seal.png");
  if (!seal) return new Response(null, { status: 404, headers });
  return new Response(seal.body, { headers: { ...headers, "Content-Type": "image/png" } });
}
