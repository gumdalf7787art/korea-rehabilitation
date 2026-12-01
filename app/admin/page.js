import { redirect } from "next/navigation";
import { managementUrl } from "./management-url";

export default async function LegacyManagement({ searchParams }) {
  const { tab, ...query } = await searchParams;
  redirect(managementUrl(typeof tab === "string" ? tab : "members", query));
}
