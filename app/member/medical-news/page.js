import BoardList from "../../board-list";
import { getMedicalNews, medicalNewsSource, medicalNewsUrl } from "../../../lib/medical-news";
import { medicalNewsPage } from "../../../lib/site";
import { hiddenBoardPaths } from "../../../lib/site-management";
import "../../[...slug]/content.css";

export const metadata = {
  title: medicalNewsPage.title,
  description: "메디칼업저버가 보도한 최근 의료계 뉴스와 기사 원문 링크를 확인하세요.",
  alternates: { canonical: medicalNewsPage.path },
};

export default async function MedicalNews({ searchParams }) {
  const [headlines, query, hidden] = await Promise.all([getMedicalNews(), searchParams, hiddenBoardPaths()]);
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const page = Math.max(1, parseInt(query.p, 10) || 1);
  const rows = headlines.filter(({ href }) => !hidden.has(href))
    .map(({ href, title, date }) => ({ path: href, title, date, source: medicalNewsSource }));

  return (
    <main className="contentPage">
      <div className="contentFrame">
        <header className="contentTitle">
          <h1>{medicalNewsPage.title}</h1>
          <p>제목을 선택하면 <a href={medicalNewsUrl} target="_blank" rel="noopener noreferrer">{medicalNewsSource}</a> 기사 원문이 새 탭에서 열립니다.</p>
        </header>
        <BoardList path={medicalNewsPage.path} rows={rows} q={q} page={page}
          external empty="현재 뉴스 목록을 불러오지 못했습니다." />
      </div>
    </main>
  );
}
