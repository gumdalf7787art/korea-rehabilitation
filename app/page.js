import Link from "next/link";
import ChannelTV from "./channel-tv";
import { getChannelVideos } from "../lib/channel-videos";
import { getMedicalNews, medicalNewsSource } from "../lib/medical-news";
import HomeMenu from "./home-menu";
import HomeNews from "./home-news";
import HomeHero from "./hero-carousel";
import HomeGallery from "./home-gallery";
import HomeBanners from "./home-banners";
import "./home-banners.css";
import SponsorStrip from "./sponsor-strip";
import { permanentRedirect, redirect } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { articles, archiveEvents, galleryPosts } from "../lib/content";
import { portalEnv } from "../lib/portal";
import { listLegacyBoard } from "../lib/legacy-board-store";
import { applyImportedBoardEdit, importedBoardEdits } from "../lib/imported-board-edits";
import { activeBanners, hiddenBoardPaths, publicGallery } from "../lib/site-management";
import { siteName, siteUrl, description, medicalNewsPage } from "../lib/site";
export const metadata = { alternates: { canonical: "/" } };
async function readHome() {
  const { DB } = await portalEnv();
  const now = new Date().toISOString();
  const [event, notices, insurance, events] = await Promise.all([
    DB.prepare(
      "SELECT * FROM events WHERE published=1 AND is_test=0 AND ends_at>=? ORDER BY starts_at LIMIT 1",
    )
      .bind(now)
      .first(),
    ...["news", "insurance"].map((section) => DB.prepare(
      "SELECT id,section,title,updated_at FROM articles WHERE published=1 AND section=? ORDER BY updated_at DESC LIMIT 12",
    ).bind(section).all()),
    DB.prepare(
      "SELECT id,title,updated_at FROM events WHERE published=1 AND is_test=0 ORDER BY updated_at DESC LIMIT 12",
    ).all(),
  ]);
  return { event, posts: [...notices.results, ...insurance.results], events: events.results };
}

function recentNews(posts, events, legacyGroups, gallery, hidden, edits) {
  const sources = new Set(legacyGroups.flatMap(([, rows]) => rows.map((row) => row.source)));
  const entries = [
    ...posts.map((post) => ({
      href: "/" + post.section + "/post/" + post.id,
      title: post.title,
      category: post.section === "insurance" ? "insurance" : "notices",
      date: post.updated_at.slice(0, 10),
    })),
    ...events.map((event) => ({
      href: "/education/event/" + event.id,
      title: event.title,
      category: "events",
      date: event.updated_at.slice(0, 10),
    })),
    ...legacyGroups.flatMap(([category, rows]) => rows.map((row) => ({
      href: row.path,
      title: row.title,
      category,
      date: row.date,
      image: row.images[0],
    }))),
    ...[...articles.map((post) => applyImportedBoardEdit(post, edits)), ...archiveEvents, ...gallery]
      .filter((row) => !hidden.has(row.path) && !sources.has(row.source))
      .map((row) => ({
        href: row.path,
        title: row.title,
        category: row.path.startsWith("/insurance/") ? "insurance"
          : row.path.startsWith("/education/") ? "events"
          : row.path.startsWith("/news/gallery/") ? "gallery" : "notices",
        date: row.date || row.postedDate || "",
        image: row.cover || row.thumbnail || row.links?.find((link) => link.href.startsWith("/media/"))?.href,
      })),
  ];
  const countByCategory = {};
  return entries.sort((a, b) => b.date.localeCompare(a.date)).filter(({ category }) => {
    countByCategory[category] = (countByCategory[category] || 0) + 1;
    return countByCategory[category] <= 12;
  });
}
const previousMenus = {
  "1/5": "/about/greeting",
  "1/6": "/about/history",
  "1/7": "/about/rules",
  "1/8": "/about/organization",
  "1/9": "/about/contact",
  "3/10": "/news/notices",
  "3/11": "/education/library",
  "3/12": "/support",
  "3/14": "/member/documents",
  "3/22": "/insurance/notices",
  "3/23": "/news/gallery",
  "3/25": "/support/consultation",
  "4/18": "/education/calendar",
  "4/19": "/member",
  "4/20": "/education/calendar",
};
export default async function Home({ searchParams }) {
  const query = await searchParams;
  if (typeof query.c === "string" && Object.hasOwn(previousMenus, query.c)) {
    if (query.uid) {
      const migrated = [...archiveEvents, ...articles, ...galleryPosts].find(
        (p) =>
          p.source && new URL(p.source).searchParams.get("uid") === query.uid,
      );
      if (migrated) permanentRedirect(migrated.path);
      if (
        process.env.NEXT_PUBLIC_LEGACY_URL &&
        process.env.NEXT_PUBLIC_LEGACY_URL.replace(/\/$/, "") !== siteUrl
      ) {
        redirect(
          process.env.NEXT_PUBLIC_LEGACY_URL.replace(/\/$/, "") +
            "/?" +
            new URLSearchParams({ c: query.c, uid: String(query.uid) }),
        );
      }
    } else {
      permanentRedirect(previousMenus[query.c]);
    }
  }
  const [{ event, posts, events }, videos, legacyNotices, legacyInsurance, headlines, banners, gallery, hidden, edits] = await Promise.all([
    readHome(), getChannelVideos(), listLegacyBoard("notices"), listLegacyBoard("insurance"),
    getMedicalNews(), activeBanners(), publicGallery(), hiddenBoardPaths(), importedBoardEdits(),
  ]);
  const newsItems = recentNews(posts, events, [
    ["notices", legacyNotices], ["insurance", legacyInsurance],
  ], gallery, hidden, edits);
  const isOpen =
    event &&
    event.opens_at <= new Date().toISOString() &&
    event.closes_at >= new Date().toISOString();
  const boardSections = [
    {
      id: "home-notices",
      title: "공지사항",
      href: "/news/notices",
      entries: newsItems.filter(({ category, href }) => category === "notices" && !href.startsWith("/news/policy/")).slice(0, 6),
    },
    {
      id: "home-insurance",
      title: "보험·청구 안내",
      href: "/insurance/notices",
      entries: newsItems.filter(({ category }) => category === "insurance").slice(0, 6),
    },
    {
      id: "home-medical-news",
      title: medicalNewsPage.title,
      href: medicalNewsPage.path,
      external: true,
      entries: headlines.filter(({ href }) => !hidden.has(href)).slice(0, 6),
    },
  ];
  const schema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: siteName,
    url: siteUrl,
    description,
    inLanguage: "ko",
    publisher: { "@id": siteUrl + "/#organization" },
  };
  return (
    <main className="home">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
        }}
      />
      <HomeHero
        event={
          event && {
            id: event.id,
            title: event.title,
            location: event.location,
            date: new Date(event.starts_at).toLocaleDateString("ko-KR", {
              timeZone: "Asia/Seoul",
            }),
          }
        }
        isOpen={isOpen}
      />
      <HomeBanners banners={banners} />
      <div className="homeHighlights">
        <HomeMenu />
        <div className="homeBody">
          <HomeNews items={newsItems} />
        </div>
      </div>
      <div className="homeBody">
        <div className="homeSection homeBoardGrid">
          {boardSections.map(({ id, title, href, external, entries }) => (
            <section key={id} aria-labelledby={id}>
              <div className="sectionTitle">
                <h2 id={id}>{title}</h2>
                <Link href={href} aria-label={`${title} 더보기`}>
                  더보기 <ChevronRight size={15} aria-hidden="true" />
                </Link>
              </div>
              {entries.length ? (
                <ul className="homeBoardList">
                  {entries.map((entry) => {
                    const label = <><span>{entry.title}</span>{entry.date && (
                      <time dateTime={entry.date}>{entry.date.replaceAll("-", ".")}</time>
                    )}</>;
                    return (
                      <li key={entry.href}>
                        {external ? <a href={entry.href} target="_blank" rel="noopener noreferrer">{label}</a>
                          : <Link href={entry.href}>{label}</Link>}
                      </li>
                    );
                  })}
                </ul>
              ) : <p className="homeBoardEmpty">{external ? "뉴스를 불러오지 못했습니다." : "최근 게시글이 없습니다."}</p>}
              {external && <small className="homeBoardSource">출처 {medicalNewsSource}</small>}
            </section>
          ))}
        </div>
        <section className="homeSection homeQa" aria-labelledby="homeQaTitle">
          <div>
            <h2 id="homeQaTitle">Q&amp;A 게시판</h2>
            <p>의사회 활동과 회원 서비스에 대해 궁금한 점을 남기고 사무국 답변을 확인하세요.</p>
          </div>
          <Link href="/member/consult/qa">
            Q&amp;A 게시판 바로가기 <ChevronRight size={17} aria-hidden="true" />
          </Link>
        </section>
        <HomeGallery photos={gallery.filter(({ cover }) => cover)
          .sort((a, b) => b.date.localeCompare(a.date))
          .slice(0, 12)
          .map(({ path, title, cover }) => ({ path, title, cover }))} />
        <ChannelTV videos={videos} />
      </div>
      <SponsorStrip />
    </main>
  );
}
