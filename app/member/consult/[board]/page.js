import { notFound } from "next/navigation";
import { legalConsultationPage } from "../../../../lib/site";
import Consult from "../page";

export async function generateMetadata({ params }) {
  const { board } = await params;
  return { title: board === "qa" ? "Q&A게시판" : legalConsultationPage.title };
}

export default async function MemberBoard({params,searchParams}) {
  const { board } = await params;
  if (!["qa","insurance"].includes(board)) notFound();
  return <Consult searchParams={searchParams} board={board}/>;
}
