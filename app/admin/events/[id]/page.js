import { redirect } from "next/navigation";
import { managementUrl } from "../../management-url";

export default async function LegacyManagement({ params }) {
  redirect(managementUrl("events", { event: (await params).id }));
}
