import { redirect } from "next/navigation";
import { handoutAdminUrl } from "../management-url";

export default async function LegacyHandoutManagement({ searchParams }) {
  const { event, notice, replace } = await searchParams;
  redirect(handoutAdminUrl({
    ...(typeof event === "string" && { handout: event }),
    ...(typeof notice === "string" && { notice }),
    ...(typeof replace === "string" && { replace }),
  }));
}
