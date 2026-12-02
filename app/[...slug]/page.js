import { findLegacyPost, listLegacyBoard } from "../../lib/legacy-board-store";
import { applyImportedBoardEdit, importedBoardEdits } from "../../lib/imported-board-edits";
import BoardList, { BoardAnswerStatus, BoardPrivateBadge } from "../board-list";
import LectureCards from "../lecture-cards";
import { CommunityReply, LegalPostAccess } from "../member/consult/legal-reply";
import { BoardPostFooter, BoardPublicNote, BoardWriteButton, isPublicBoardEditing, PublicBoardEditor } from "../board-admin-tools";
import { currentMember } from "../../lib/portal";
import { boardListHref, boardPostHref, isCommunityBoard, publicBoardForPath, publicBoardNames, publicBoardPaths } from "../../lib/public-boards";
import WritingContent from "@gumdalf7787art/website-writing-module/renderer";
import { boardMediaBase, communityMediaBase, getCommunityBoardPost, getResourceBoardPost, listResourceBoardPosts } from "../../lib/board-posts";
import ConferenceContent from "../conference-content";
import ConferenceApplication from "../conference-application";
import ConferenceCards from "../conference-cards";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  articles,
  childPages,
  matchesQuery,
  publicPages,
  searchContent,
  sections,
} from "../../lib/content";
import {
  getArticle,
  getPublicEvent,
  listArticles,
  listClinics,
  listEvents,
  listLectureFiles,
  listPublicFiles,
} from "../../lib/content-store";
import { boardPathVisibility, getGalleryPost, hiddenBoardPaths, publicGallery, visibleImportedBoardPost } from "../../lib/site-management";

import { siteUrl, siteName } from "../../lib/site";
import "./content.css";

export const dynamic = "force-dynamic";
const searchPage = {
  path: "/search",
  title: "통합검색",
  description: "학술대회, 강의, 보험 자료와 회원 서비스를 한 번에 검색하세요.",
};
const index = new Map(
  [...publicPages, searchPage].map((page) => [page.path, page]),
);

async function resolvePage(slug, includePrivate = false, memberId = null) {
  const path = "/" + slug.join("/");
  const community = slug.length === 4 && publicBoardForPath(path);
  if (isCommunityBoard(community)) return getCommunityBoardPost(community, slug[3], includePrivate, memberId);
  const status = slug.length === 3 ? (await boardPathVisibility()).get(path) : undefined;
  if (status === "deleted" || (status === "private" && !includePrivate)) return null;
  if (index.has(path)) {
    const original = index.get(path);
    if (slug.length !== 3) return original;
    const edited = applyImportedBoardEdit(original, await importedBoardEdits());
    return status === "private" ? { ...edited, boardHidden: true } : edited;
  }
  if (slug.length === 3 && path.startsWith("/news/gallery/")) return getGalleryPost(slug[2], includePrivate);
  if (slug.length === 3 && path.startsWith("/education/library/")) return getResourceBoardPost("lecture", slug[2], includePrivate);
  if (slug.length === 3 && path.startsWith("/member/documents/")) return getResourceBoardPost("files", slug[2], includePrivate);
  if (slug.length === 3 && slug[0] === "education" && slug[1] === "event")
    return getPublicEvent(slug[2]);
  if (
    slug.length === 3 &&
    ["news", "insurance"].includes(slug[0]) &&
    slug[1] === "post"
  )
    return getArticle(slug[0], slug[2], includePrivate);
  const legacy = await findLegacyPost(path);
  return legacy && status === "private" ? { ...legacy, boardHidden: true } : legacy;
}
export async function generateMetadata({ params, searchParams }) {
  const page = await resolvePage((await params).slug);
  if (!page) return { robots: { index: false, follow: false } };
  const query = await searchParams;
  const robots = {
    index: !page.membersOnly && page.path !== "/search" && !query.q && !query.p && !query.conference,
    follow: true,
  };
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: page.path },
    robots,
    openGraph: {
      type: page.group && page.group !== "행사 기록" ? "article" : "website",
      title: page.title,
      description: page.description,
      url: page.path,
      locale: "ko_KR",
      siteName,
      images: ["/media/hero.webp"],
    },
  };
}
function QueryForm({
  path,
  q,
  label = "검색어",
  placeholder = "제목 또는 키워드",
  filters = {},
}) {
  return (
    <form role="search" method="get" action={path} className="contentSearch">
      {Object.entries(filters).filter(([, value]) => value).map(([name, value]) =>
        <input key={name} type="hidden" name={name} value={value} />
      )}
      <label>
        <span className="contentVisuallyHidden">{label}</span>
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder={placeholder}
          maxLength={100}
        />
      </label>
      <button type="submit">검색</button>
      {q && <Link href={boardListHref(path, filters)}>초기화</Link>}
    </form>
  );
}
function ActionLinks({ links = [] }) {
  return links.length ? (
    <div className="contentActions">
      {links.map(({ href, label }) => (
        <a key={href} href={href}>
          {label}
        </a>
      ))}
    </div>
  ) : null;
}
function ResultList({ rows, empty = "공개된 자료가 없습니다.", listHref }) {
  if (!rows.length) return <p className="contentEmpty">{empty}</p>;
  return (
    <ul className="contentRows">
      {rows.map((row) => (
        <li key={row.path}>
          <a href={listHref ? boardPostHref(row.path, listHref) : row.path}>
            <span className="contentRowCopy">
              {row.group && <small>{row.group}</small>}
              <strong>{row.title}</strong>
              {row.description && <span>{row.description}</span>}
            </span>
            {row.date && (
              <time dateTime={row.date}>{row.date.replaceAll("-", ".")}</time>
            )}
          </a>
        </li>
      ))}
    </ul>
  );
}
function PagedList({ rows, path, q, page, empty, type, boardList = false }) {
  const perPage = 12;
  const count = Math.max(1, Math.ceil(rows.length / perPage));
  const current = Math.min(count, page);
  function href(p) {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (type) params.set("type", type);
    params.set("p", String(p));
    return path + "?" + params;
  }
  return (
    <>
      <ResultList
        rows={rows.slice((current - 1) * perPage, current * perPage)}
        empty={empty}
        listHref={boardList ? boardListHref(path, { q, p: current }) : undefined}
      />
      {count > 1 && (
        <nav className="contentPager" aria-label="목록 페이지">
          {current > 1 && <Link href={href(current - 1)}>이전</Link>}
          <span>
            {current} / {count}
          </span>
          {current < count && <Link href={href(current + 1)}>다음</Link>}
        </nav>
      )}
    </>
  );
}
const filter = (rows, q) =>
  rows.filter((r) =>
    matchesQuery(
      [r.title, r.description, r.group, r.date, r.effective]
        .filter(Boolean)
        .join(" "),
      q,
    ),
  );
const byDate = (a, b) => (b.date || "").localeCompare(a.date || "");

async function Listing({ model, q, page, searchType, staffBoard, member, lectureFilters }) {
  const { view, path } = model;
  if (view === "clinics") {
    const clinics = await listClinics(q);
    return (
      <>
        <QueryForm path={path} q={q} placeholder="지역 또는 병의원명" />
        {clinics.length ? (
          <ul className="contentClinics">
            {clinics.map((c) => (
              <li key={c.name + c.address}>
                <small>{c.region}</small>
                <h2>{c.name}</h2>
                <p>{c.address}</p>
                <ActionLinks
                  links={[
                    {
                      label: c.phone,
                      href: "tel:" + c.phone.replace(/[^+\d]/g, ""),
                    },
                    ...(c.site_url
                      ? [{ label: "병의원 홈페이지", href: c.site_url }]
                      : []),
                  ]}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="contentEmpty">
            {q
              ? "검색 조건에 맞는 회원 병의원이 없습니다."
              : "현재 공개된 회원 병의원이 없습니다."}{" "}
            대한재활의학회 병원 검색에서 다른 의료기관을 확인할 수 있습니다.
          </p>
        )}
      </>
    );
  }
  let rows = [];
  let empty = q
    ? "검색 결과가 없습니다. 다른 검색어를 입력해 주세요."
    : "공개된 자료가 없습니다.";
  if (view === "search") {
    if (!q)
      return (
        <>
          <QueryForm
            path={path}
            q=""
            label="통합검색"
            placeholder="예: 근전도, 연회비, 초음파"
          />
          <h2>바로 찾기</h2>
          <ActionLinks
            links={["근전도", "초음파", "연회비", "법률상담"].map((word) => ({
              label: word,
              href: "/search?q=" + encodeURIComponent(word),
            }))}
          />
        </>
      );
    const [dbArticles, events, files, gallery, hidden, lectures, documents, edits] = await Promise.all([
      listArticles("", q),
      listEvents(q),
      listPublicFiles("", q),
      publicGallery(),
      hiddenBoardPaths(),
      listResourceBoardPosts("lecture", q),
      listResourceBoardPosts("files", q),
      importedBoardEdits(),
    ]);
    const searchable = ({ path }) => !path.startsWith("/news/gallery/") && !hidden.has(path);
    const editedStatic = publicPages.filter((page) => edits.has(page.path) && searchable(page))
      .map((page) => applyImportedBoardEdit(page, edits));
    const staticResults = [
      ...searchContent(q).filter((page) => searchable(page) && !edits.has(page.path)),
      ...filter(editedStatic, q),
    ];
    rows = [...dbArticles, ...events, ...files, ...staticResults, ...filter(gallery, q), ...lectures, ...documents];
    const kinds = [
      [
        "education",
        "학술·교육",
        (r) =>
          r.path.startsWith("/education") ||
          r.path.startsWith("/member/events") ||
          r.group === "공개 강의",
      ],
      [
        "insurance",
        "보험·청구",
        (r) =>
          r.path.startsWith("/insurance") ||
          ["서식", "보험 자료"].includes(r.group),
      ],
      ["news", "소식·정책", (r) => r.path.startsWith("/news")],
    ];
    const sections = kinds.map(([key, title, test]) => ({
      key,
      title,
      rows: rows.filter(test),
    }));
    sections.push({
      key: "services",
      title: "회원·국민 안내",
      rows: rows.filter((r) => !kinds.some(([, , test]) => test(r))),
    });
    const selected = sections.find((s) => s.key === searchType);
    return (
      <>
        <QueryForm
          path={path}
          q={q}
          label="통합검색"
          placeholder="학술대회, 보험 자료, 회원 서비스"
        />
        <nav className="contentTabs" aria-label="검색 결과 분류">
          {[{ key: "", title: "전체", rows }, ...sections].map((s) => (
            <Link
              key={s.key}
              aria-current={
                s.key === (selected?.key || "") ? "page" : undefined
              }
              href={
                "/search?" +
                new URLSearchParams({ q, ...(s.key ? { type: s.key } : {}) })
              }
            >
              {s.title} {s.rows.length}
            </Link>
          ))}
        </nav>
        <h2>
          {selected?.title || "전체 검색 결과"}{" "}
          <span className="contentCount">
            {(selected?.rows || rows).length}건
          </span>
        </h2>
        <PagedList
          rows={selected?.rows || rows}
          empty={empty}
          path={path}
          q={q}
          page={page}
          type={selected?.key}
        />
      </>
    );
  } else if (view === "events") {
    return <ConferenceCards published={await listEvents()} />;
  } else if (["insurance", "notices", "policy"].includes(view)) {
    const includePrivate = Boolean(staffBoard);
    const section = view === "insurance" ? "insurance" : "news";
    const archive = articles.filter((r) =>
      view === "insurance"
        ? r.path.startsWith("/insurance/")
        : r.path.startsWith("/news/" + view + "/"),
    );
    const [newArticles, files] = await Promise.all([
      view === "policy" ? [] : listArticles(section, q, includePrivate),
      view === "insurance" ? listPublicFiles("insurance", q, includePrivate) : [],
    ]);
    const [visibility, edits] = await Promise.all([boardPathVisibility(), importedBoardEdits()]);
    const staticPosts = archive.map((post) => visibleImportedBoardPost(post, visibility, includePrivate))
      .filter(Boolean).map((post) => applyImportedBoardEdit(post, edits));
    rows = [...newArticles, ...files, ...filter(staticPosts, q)].sort(byDate);
  } else if (view === "lecture") {
    return <LectureListing path={path} q={q} page={page} searchType={searchType} member={member} filters={lectureFilters} />;
  } else if (view === "form") {
    rows = await listPublicFiles("form", q);
    if (!q) empty = "공개 서식이 없습니다. 정회원 자료실에서 이용 가능한 서식을 확인하세요.";
  } else {
    return null;
  }
  const imported = await listLegacyBoard(view, Boolean(staffBoard));
  if (imported.length) {
    const importedSources = new Set(imported.map(post => post.source));
    rows = [...rows.filter(row => !importedSources.has(row.source)), ...filter(imported, q)].sort(byDate);
  }
  if (["insurance", "notices"].includes(view))
    return <BoardList rows={rows} path={path} q={q} type={searchType} page={page} empty={empty} />;
  return (
    <>
      <QueryForm
        path={path}
        q={q}
        placeholder="제목 또는 키워드"
      />
      <PagedList rows={rows} empty={empty} path={path} q={q} page={page} boardList />
    </>
  );
}

function lectureConference(title) {
  const match = /^\[([^\]\r\n]+)\](?:\s*_\s*([A-Z])\s*룸\s*_)?/i.exec(title);
  if (!match?.[1].includes("학술대회")) return {};
  const conference = match[1].replace(/\s+/g, " ").replace(/\s*학술대회/, " 학술대회").trim();
  if (conference.length > 100) return {};
  return { conference, room: match[2]?.toUpperCase() };
}

async function LectureListing({ path, q, page, searchType, member, filters }) {
  const staff = member?.role === "staff";
  const loadRows = async (keyword) => {
    const [files, posts] = await Promise.all([listLectureFiles(keyword, member), listResourceBoardPosts("lecture", keyword, staff)]);
    return [...files, ...posts].sort(byDate).map((row) => ({ ...row, ...lectureConference(row.title) }));
  };
  const results = loadRows(q);
  const [matching, catalog] = await Promise.all([results, q ? loadRows("") : results]);
  const conferences = new Map();
  for (const { conference, room } of catalog) {
    if (!conference) continue;
    if (!conferences.has(conference)) conferences.set(conference, new Set());
    if (room) conferences.get(conference).add(room);
  }
  const conference = conferences.has(filters.conference) ? filters.conference : "";
  const rooms = conferences.get(conference) ?? new Set();
  const room = rooms.has(filters.room) ? filters.room : "";
  const type = searchType === "title" ? searchType : undefined;
  const rows = matching.filter((row) =>
    (!conference || row.conference === conference) &&
    (!room || row.room === room) &&
    (!type || matchesQuery(row.title, q)),
  );
  const perPage = 12;
  const pages = Math.max(1, Math.ceil(rows.length / perPage));
  const current = Math.min(page, pages);
  const href = (p) => boardListHref(path, { q, type, p, conference, room });
  return <>
    {conferences.size > 0 && <div className="lectureFilters">
      <nav className="lectureFilterRow" aria-label="학술대회 선택">
        <Link href={boardListHref(path, { q, type })} scroll={false} aria-current={!conference ? "true" : undefined}>전체 학술대회</Link>
        {[...conferences.keys()].map((name) =>
          <Link key={name} href={boardListHref(path, { q, type, conference: name })} scroll={false}
            aria-current={conference === name ? "true" : undefined}>{name}</Link>
        )}
      </nav>
      {rooms.size > 0 && <nav className="lectureFilterRow lectureFilterRooms" aria-label="강의실 선택">
        <Link href={boardListHref(path, { q, type, conference })} scroll={false} aria-current={!room ? "true" : undefined}>전체</Link>
        {[...rooms].sort().map((name) =>
          <Link key={name} href={boardListHref(path, { q, type, conference, room: name })} scroll={false}
            aria-current={room === name ? "true" : undefined}>{name}룸</Link>
        )}
      </nav>}
    </div>}
    <QueryForm path={path} q={q} label="학술동영상 검색" placeholder="강의 제목 또는 강사명"
      filters={{ type, conference, room }} />
    {rows.length ? <LectureCards rows={rows.slice((current - 1) * perPage, current * perPage)}
      listHref={href(current)} signedIn={Boolean(member)} staff={staff} />
      : <p className="contentEmpty">{q ? "검색 결과가 없습니다." : "등록된 학술동영상이 없습니다."}</p>}
    {pages > 1 && <nav className="contentPager" aria-label="학술동영상 페이지">
      {current > 1 && <Link href={href(current - 1)}>이전</Link>}
      <span>{current} / {pages}</span>
      {current < pages && <Link href={href(current + 1)}>다음</Link>}
    </nav>}
  </>;
}
async function Gallery({ q, page, staff }) {
  const posts = filter(await publicGallery(Boolean(staff)), q);
  const perPage = 12;
  const lastPage = Math.max(1, Math.ceil(posts.length / perPage));
  const current = Math.min(page, lastPage);
  const url = (number) => boardListHref(publicBoardPaths.gallery, { q, p: number });
  return (
    <>
      <QueryForm path="/news/gallery" q={q} placeholder="행사명으로 검색" />
      <div className="contentGallery">
        {posts.slice((current - 1) * perPage, current * perPage).map(post => (
          <article key={post.path}>
            <Link href={boardPostHref(post.path, url(current))}>
              <figure>
                {post.cover && <img src={post.cover} alt="" loading="lazy" width="640" height="400" />}
                <figcaption>{post.title}</figcaption>
              </figure>
            </Link>
            {post.boardHidden && <BoardPrivateBadge />}
          </article>
        ))}
      </div>
      {!posts.length && <p className="contentEmpty">검색 결과가 없습니다.</p>}
      {lastPage > 1 && <nav className="contentPager" aria-label="포토갤러리 페이지">
        {current > 1 && <Link href={url(current - 1)}>이전</Link>}
        <span>{current} / {lastPage}</span>
        {current < lastPage && <Link href={url(current + 1)}>다음</Link>}
      </nav>}
    </>
  );
}
async function Overview({ section }) {
  const children = childPages(section.slug);
  let feature;
  if (section.slug === "news" || section.slug === "insurance") {
    const [hidden, edits] = await Promise.all([hiddenBoardPaths(), importedBoardEdits()]);
    const rows = [
      ...(await listArticles(section.slug)),
      ...articles.filter((a) => a.path.startsWith("/" + section.slug + "/") && !hidden.has(a.path))
        .map((post) => applyImportedBoardEdit(post, edits)),
    ].sort(byDate);
    feature = {
      title: section.slug === "news" ? "최근 소식" : "보험 자료",
      rows: rows.slice(0, 4),
    };
  }
  return (
    <>
      <div className="contentTiles">
        {children.map((c) => (
          <Link key={c.path} href={c.path}>
            <h2>{c.title}</h2>
            <p>{c.description}</p>
          </Link>
        ))}
      </div>
      {feature && (
        <section className="contentFeature">
          <h2>{feature.title}</h2>
          <ResultList rows={feature.rows} empty={feature.empty} />
        </section>
      )}
    </>
  );
}
function Breadcrumbs({ section, model, parent }) {
  const crumbs = [{ path: "/", title: "홈" }];
  if (section && model.path !== "/" + section.slug)
    crumbs.push({ path: "/" + section.slug, title: section.title });
  if (parent) crumbs.push({ path: parent.path, title: parent.title });
  crumbs.push(model);
  const structured = [
    {
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: p.title,
        item: siteUrl + p.path,
      })),
    },
  ];
  if (model.faq)
    structured.push({
      "@type": "FAQPage",
      mainEntity: model.faq.map(([question, answer]) => ({
        "@type": "Question",
        name: question,
        acceptedAnswer: { "@type": "Answer", text: answer },
      })),
    });
  if (model.date && !model.membersOnly && model.group !== "행사 기록")
    structured.push({
      "@type": "Article",
      headline: model.title,
      description: model.description,
      dateModified: model.date,
      mainEntityOfPage: siteUrl + model.path,
      publisher: { "@id": siteUrl + "/#organization" },
    });
  if (model.group === "행사 기록" && model.date) {
    const venue = model.facts.find(([key]) => key === "장소")?.[1];
    structured.push({
      "@type": "EducationEvent",
      name: model.title,
      startDate: model.date,
      url: siteUrl + model.path,
      organizer: { "@id": siteUrl + "/#organization" },
      ...(venue ? { location: { "@type": "Place", name: venue } } : {}),
    });
  }
  if (model.event)
    structured.push({
      "@type": "EducationEvent",
      name: model.title,
      description: model.description,
      url: siteUrl + model.path,
      organizer: { "@id": siteUrl + "/#organization" },
      ...model.event,
    });
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": structured,
          }).replace(/</g, "\\u003c"),
        }}
      />

    </>
  );
}
const boardNames = {
  "/news/notices": "공지사항",
  "/news/post": "공지사항",
  "/news/policy": "정책 활동",
  "/news/gallery": "포토갤러리",
  "/insurance/notices": "보험",
  "/insurance/post": "보험",
  "/education/library": "학술동영상",
  "/member/documents": "자료실",
};

function ConferenceArchive({ model }) {
  const { program, programNote, archiveBody, archiveSource, archiveSummary, attachments } = model;
  return (
    <section className="conferenceProgram" aria-labelledby="conference-program-title">
      <h2 id="conference-program-title">{program ? "학술대회 프로그램" : "행사 자료"}</h2>
      {programNote && <p>{programNote}</p>}
      {archiveSummary && <p>{archiveSummary}</p>}
      {program && <img src={program.image} width={program.width} height={program.height}
        alt={model.title + " 공식 프로그램"} />}
      {archiveBody && <div className="legacyBody conferenceArchiveBody" dangerouslySetInnerHTML={{ __html: archiveBody }} />}
      {!program && !archiveBody && !archiveSummary && !attachments?.length && (
        <p>기존 게시물에 별도 본문이나 첨부자료가 없습니다.</p>
      )}
      <div className="contentActions">
        <Link href="/education/calendar">학술대회 목록</Link>
        {program && <a href={program.image} download>프로그램 이미지 다운로드</a>}
        {attachments?.map(({ path, label }) => <a key={label} href={path} download={label}>{label}</a>)}
        {archiveSource && <a href={archiveSource} target="_blank" rel="noopener noreferrer">출처 보기</a>}
      </div>
    </section>
  );
}

function BoardPostTitle({ model, board }) {
  return (
    <header>
      <p className="boardPostCategory">{board}</p>
      <div className="boardPostHeading">
        <h1>{model.title}</h1>
        <div className="boardPostMeta">
          <span>작성자 <b>{model.author || "—"}</b></span>
          <span>작성일 {model.date
            ? <time dateTime={model.date}>{model.date.replaceAll("-", ".")}</time>
            : "—"}</span>
          <span>조회수 {model.views?.toLocaleString("ko-KR") ?? "—"}</span>
          {model.legal && <BoardAnswerStatus answered={model.legal.answered} />}
        </div>
      </div>
    </header>
  );
}

export default async function ContentPage({ params, searchParams }) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const managedBoard = publicBoardForPath("/" + slug.join("/"));
  const member = managedBoard ? await currentMember() : null;
  const staff = member?.role === "staff";
  const model = await resolvePage(slug, staff, member?.id);
  if (!model) notFound();
  const staffBoard = staff && model.path === publicBoardPaths[managedBoard] ? managedBoard : null;
  const composing = staffBoard && isPublicBoardEditing(query);
  const section = sections.find((s) => s.slug === slug[0]);
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const page = Math.max(1, parseInt(query.p, 10) || 1);
  const isConferenceArchive = model.group === "행사 기록";
  const parent = isConferenceArchive ? index.get("/education/calendar")
    : slug.length === 3 ? index.get("/" + slug.slice(0, 2).join("/")) : null;
  const community = isCommunityBoard(managedBoard);
  const board = community ? publicBoardNames[managedBoard] : slug.length === 3 && boardNames["/" + slug.slice(0, 2).join("/")];
  const isBoardPost = Boolean(board && model.date);
  const links = [...(model.links || [])];
  if (model.source && !isConferenceArchive) links.push({ label: "공식 원문 보기", href: model.source });
  return (
    <main className={isBoardPost ? "contentPage boardPost" : "contentPage"}>
      <div className="contentFrame">
        <Breadcrumbs section={isConferenceArchive ? null : section} model={model} parent={parent} />
        {isBoardPost ? <BoardPostTitle model={model} board={board} /> : <header
          className={model.registrationEvent || isConferenceArchive ? "contentTitle conferenceContentTitle" : "contentTitle"}>
          <h1>{model.title}</h1>
          {!isConferenceArchive && !model.registrationEvent && <p>{model.description}</p>}
        </header>}
        {slug.length === 1 && section ? (
          <Overview section={section} />
        ) : (
          <div className="contentBody">
            {staffBoard && <BoardPublicNote code={query.note} />}
            {model.contentRestricted ? <>
              <LegalPostAccess path={model.path} signedIn={Boolean(member)} />
              <BoardPostFooter post={model} list={query.list} />
            </> : composing ? <PublicBoardEditor board={staffBoard} query={query} /> : <>
            {staffBoard && <BoardWriteButton board={staffBoard} />}
            {model.group && !isBoardPost && !isConferenceArchive && (
              <div className="contentMeta">
                <span>{model.group}</span>
                {model.date && (
                  <span>
                    {model.group === "행사 기록" ? "개최" : "게시·수정"}{" "}
                    {model.date}
                  </span>
                )}
                {model.effective && <span>시행 {model.effective}</span>}
              </div>
            )}
            {model.legacyHtml && <div className="legacyBody" dangerouslySetInnerHTML={{__html: model.legacyHtml}} />}
            {model.conferenceBlocks && <ConferenceContent blocks={model.conferenceBlocks} />}
            {model.boardBlocks?.length > 0 && <WritingContent blocks={model.boardBlocks}
              mediaBaseUrl={community ? communityMediaBase : boardMediaBase} />}
            {model.registrationEvent && !model.conferenceBlocks?.length && model.registrationEvent.description && (
              <p>{model.registrationEvent.description}</p>
            )}
            {model.paragraphs?.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
            {isBoardPost && !model.membersOnly && !model.legacyHtml && !model.paragraphs?.length && !model.boardBlocks?.length && !model.images?.length && (
              <p>{model.description}</p>
            )}
            {model.images?.map((src, index) => (
              <img className="boardPostImage" key={src} src={src} loading="lazy"
                alt={model.title + " 이미지 " + (index + 1)} />
            ))}
            {model.facts && (
              <dl className="contentFacts">
                {model.facts.map(([name, value]) => (
                  <div key={name}>
                    <dt>{name}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {model.faq &&
              model.faq.map(([question, answer]) => (
                <details key={question} open className="contentFaq">
                  <summary>{question}</summary>
                  <p>{answer}</p>
                </details>
              ))}
            {isConferenceArchive && <ConferenceArchive model={model} />}
            {(model.view || model.path === "/search") && (
              <Listing
                model={
                  model.path === "/search"
                    ? { ...model, view: "search" }
                    : model
                }
                q={q}
                page={page}
                searchType={query.type}
                lectureFilters={{ conference: query.conference, room: query.room }}
                staffBoard={staffBoard}
                member={member}
              />
            )}
            {!isBoardPost && <ActionLinks links={links} />}
            {model.registrationEvent && <div className="portal conferenceRegistration">
              <ConferenceApplication event={model.registrationEvent} note={query.note} publicPage />
            </div>}
            {model.path === "/news/gallery" && <Gallery q={q} page={page} staff={staff} />}
            {community && <CommunityReply board={managedBoard} postId={slug[3]} reply={model.reply}
              legal={model.legal} staff={staff} note={query.note} />}
            {isBoardPost && <BoardPostFooter post={model} list={query.list} staff={staff} />}
            </>}
          </div>
        )}
      </div>
    </main>
  );
}
