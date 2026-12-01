import { redirect } from "next/navigation";
import { managementUrl } from "../management-url";

export default async function LegacyManagement({ searchParams }) {
  redirect(managementUrl("boards", { ...await searchParams, board: "editor" }));
}
