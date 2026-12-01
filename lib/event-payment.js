export function canIssueEventReceipt(registration) {
  return registration?.status === "registered" && registration.fee > 0 && Boolean(registration.paid_at);
}

export async function getEventPayment(DB, id, memberId) {
  const row = await DB.prepare(
    `SELECT r.id,r.fee,r.status,r.paid_at,e.title,e.is_test
     FROM registrations r JOIN events e ON e.id=r.event_id
     WHERE r.id=? AND r.member_id=?`,
  ).bind(id, memberId).first();
  return canIssueEventReceipt(row) ? row : null;
}
