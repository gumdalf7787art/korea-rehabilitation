import Link from "next/link";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import { formatHandoutSize, handoutCategories, listHandoutFiles, readHandoutEvent } from "../../../../lib/conference-handouts";
import { portalEnv } from "../../../../lib/portal";
import { conferenceHandoutsPage as page } from "../../../../lib/site";
import { Empty, Frame } from "../../../member/ui";
import "../../../member/portal.css";
import "../handouts.css";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const { DB } = await portalEnv();
  const event = await readHandoutEvent(DB, slug);
  return { title: event ? `${event.title} 강의안` : page.title };
}

export default async function EventHandoutsPage({ params }) {
  const { slug } = await params;
  const { DB } = await portalEnv();
  const event = await readHandoutEvent(DB, slug);
  if (!event) notFound();
  const files = await listHandoutFiles(DB, slug);
  const byCategory = Map.groupBy(files, ({ category }) => category);
  return <Frame title={`${event.title} 강의안`} className="handoutPage"
    description={event.event_date ? `개최일 ${event.event_date.replaceAll("-", ". ")}` : undefined}>
    <div className="handoutNav">
      <Link href={page.path}>← 강의안 목록</Link>
      <div className="actions">
        <a href={`/api/conference-handouts/${slug}/qr?format=png`} download>이 페이지 QR 코드 받기 (PNG)</a>
        <a href={`/api/conference-handouts/${slug}/qr`} download>인쇄용 SVG</a>
      </div>
    </div>
    {!files.length && <Empty>등록된 강의안이 없습니다.</Empty>}
    {Object.entries(handoutCategories).filter(([category]) => byCategory.has(category)).map(([category, label]) =>
      <section className="handoutGroup" key={category} data-featured={category === "complete"}>
        {category !== "complete" && <h2>{label}</h2>}
        {byCategory.get(category).map((file) => <article className="handoutDownloadRow" key={file.id}>
          <div><h3>{file.title}</h3><p>{file.description}</p></div>
          <a className="handoutDownloadButton" aria-label={`${file.title} PDF 다운로드`}
            href={`/api/conference-handouts/${slug}/${file.id}`} download>
            <Download size={19} aria-hidden="true" /> PDF 다운로드 <small>{formatHandoutSize(file.byte_size)}</small>
          </a>
        </article>)}
      </section>)}
  </Frame>;
}
