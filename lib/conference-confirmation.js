import "server-only";
import { cookies } from "next/headers";
import { digest } from "./portal";

export const guestRegistrationIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const cookieKey = async (eventId) => "kpa_conference_" + (await digest(eventId)).slice(0, 24);

export async function guestRegistrationIdForEvent(eventId) {
  return (await cookies()).get(await cookieKey(eventId))?.value;
}

export async function guestRegistration(db, eventId) {
  const registrationId = await guestRegistrationIdForEvent(eventId);
  if (!guestRegistrationIdPattern.test(registrationId || "")) return null;
  return db.prepare(`SELECT r.status,r.fee,r.paid_at,r.registration_category
    FROM registrations r JOIN events e ON e.id=r.event_id
    WHERE r.id=? AND r.event_id=? AND r.member_id IS NULL AND e.published=1 AND e.is_test=0`)
    .bind(registrationId, eventId).first();
}

export async function rememberGuestRegistration(eventId, registrationId, secure) {
  (await cookies()).set(await cookieKey(eventId), registrationId, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: 30 * 24 * 60 * 60,
  });
}
