import Link from "next/link";
import { formatHandoutSize, handoutCategories, handoutFileLimit, handoutPartSize, handoutSeasons, listHandoutEvents, listHandoutFiles, readHandoutEvent } from "../../../lib/conference-handouts";
import { koreaYear } from "../../../lib/portal";
import { conferenceHandoutsPage } from "../../../lib/site";
import { Empty } from "../../member/ui";
import { handoutAdminUrl } from "../management-url";
import { setHandoutPublication } from "./actions";
import { CreateHandoutForm, UploadHandoutForm } from "./forms";
import HandoutFileControls from "./file-controls";
import "../../education/handouts/handouts.css";

export default async function HandoutManagement({ db, query }) {
  const { handout: slug, notice, replace } = query;
  const [events, event] = await Promise.all([listHandoutEvents(db, true), readHandoutEvent(db, slug, true)]);
  const files = event ? await listHandoutFiles(db, event.slug, true) : [];
  const replacement = files.find((file) => file.id === replace);
  const publicPath = event && `${conferenceHandoutsPage.path}/${event.slug}`;
  const qr = event && `/api/conference-handouts/${event.slug}/qr`;
  const total = files.reduce((sum, file) => sum + file.downloads, 0);

  return <div className="handoutAdmin handoutPage">
    <div className="handoutNav"><h2>학술대회 강의안 관리</h2><Link href={conferenceHandoutsPage.path}>공개 강의안 목록</Link></div>
    <section className="box stack">
      <h2>학술대회별 자료실</h2>
      {events.length ? <ul className="handoutAdminList">{events.map((item) => <li key={item.slug}>
        <Link href={handoutAdminUrl({ handout: item.slug })} aria-current={event?.slug === item.slug ? "page" : undefined}>{item.title}</Link>
        <span className="muted">{handoutSeasons[item.season]} · {item.published ? "공개" : "비공개"} · 자료 {item.file_count}개</span>
      </li>)}</ul> : <Empty>등록된 학술대회 자료실이 없습니다.</Empty>}
    </section>
    {event ? <>
      <section className="box stack">
        <h2>{event.title}</h2>
        {notice === "empty" && <p className="handoutError" role="alert">PDF를 먼저 추가한 뒤 페이지를 공개해 주세요.</p>}
        {notice === "uploaded" && <p role="status">PDF를 추가했습니다.</p>}
        {notice === "replaced" && <p role="status">PDF를 교체했습니다.</p>}
        {notice === "edited" && <p role="status">파일 정보를 수정했습니다.</p>}
        {notice === "deleted" && <p role="status">파일을 삭제했습니다.</p>}
        {notice === "deleted-cleanup" && <p role="status">파일을 목록에서 삭제했습니다. 저장소 원본 정리에 실패했습니다.</p>}
        <form action={setHandoutPublication} className="actions">
          <input type="hidden" name="event" value={event.slug} />
          <input type="hidden" name="publish" value={event.published ? "0" : "1"} />
          <button type="submit" className={event.published ? "secondary" : undefined}>{event.published ? "비공개로 전환" : "페이지 공개"}</button>
          {event.published && <Link className="action secondary" href={publicPath}>공개 페이지 열기</Link>}
        </form>
        {event.published && <div className="handoutQr">
          <img src={qr} alt={`${event.title} 공개 강의안 페이지 QR 코드`} />
          <div><h3>공개 페이지 QR 코드</h3><div className="actions">
            <a className="action secondary" href={`${qr}?format=png`} download>인쇄용 PNG 저장</a>
            <a className="action secondary" href={qr} download>인쇄용 SVG 저장</a>
          </div></div>
        </div>}
        <h3 id="handout-files">파일별 다운로드</h3>
        <p>총 <strong className="handoutCount">{total.toLocaleString("ko-KR")}회</strong></p>
        {files.length ? <ul className="handoutAdminList">{files.map((file) => <li key={file.id}>
          <div><strong>{file.title}</strong><div className="muted"><small>{handoutCategories[file.category]} · 표시 순서 {file.position} · {formatHandoutSize(file.byte_size)}</small></div></div>
          <span className="actions">
            <span className="handoutCount">{file.downloads.toLocaleString("ko-KR")}회</span>
            <Link className="action secondary" aria-label={`${file.title} PDF 교체`}
              href={handoutAdminUrl({ handout: event.slug, replace: file.id }) + "#handout-upload"}>PDF 교체</Link>
            <HandoutFileControls slug={event.slug} file={{ id: file.id, title: file.title, position: file.position }} />
          </span>
        </li>)}</ul> : <Empty>추가된 PDF가 없습니다.</Empty>}
      </section>
      <section className="box stack" id="handout-upload">
        <h2>{replacement ? "강의안 PDF 교체" : "강의안 PDF 추가"}</h2>
        <UploadHandoutForm key={`${event.slug}:${replacement?.id || "new"}`} slug={event.slug} categories={handoutCategories}
          limit={handoutFileLimit} partSize={handoutPartSize} replacement={replacement}
          nextPosition={Math.min(9999, (files.at(-1)?.position || 0) + 10)} />
      </section>
    </> : <section className="box stack">
      <h2>새 학술대회 자료실</h2>
      <CreateHandoutForm seasons={handoutSeasons} year={koreaYear()} />
    </section>}
    {event && <Link className="action secondary" href={handoutAdminUrl()}>새 학술대회 자료실 만들기</Link>}
  </div>;
}
