import Link from "next/link";
import { dateKR, fields, id, portalEnv, requireStaff, timestamp, withNote } from "../../lib/portal";
import { Empty, Field } from "../member/ui";
import { managementUrl } from "./management-url";
import { saveSiteImage } from "./site-image";

function koreaTime(value) {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return undefined;
  const date = new Date(value + ":00+09:00");
  if (Number.isFinite(+date) && formTime(date) === value) return date.toISOString();
}

function formTime(value) {
  return value ? new Date(+new Date(value) + 9 * 3600000).toISOString().slice(0, 16) : "";
}

function safeLink(value) {
  if (!value) return true;
  if (/[\\\s\u0000-\u001f\u007f]/.test(value)) return false;
  if (value.startsWith("/")) return !value.startsWith("//");
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

async function save(form) {
  "use server";
  await requireStaff();
  const { DB } = await portalEnv();
  const key = fields(form, "id");
  const back = managementUrl("banners", key ? { edit: key } : {});
  const kind = fields(form, "kind");
  const title = fields(form, "title");
  const body = fields(form, "body");
  const link = fields(form, "link");
  const start = koreaTime(fields(form, "start"));
  const end = koreaTime(fields(form, "end"));
  if (!["popup", "notice"].includes(kind) || !title || title.length > 120 ||
      body.length > 1500 || link.length > 1000 || !safeLink(link) ||
      start === undefined || end === undefined || (start && end && start >= end)) {
    withNote(back, "invalid");
  }
  const previous = key && await DB.prepare("SELECT image_key,updated_at FROM site_banners WHERE id=?").bind(key).first();
  if (key && !previous) withNote(managementUrl("banners"), "missing");
  if (previous && previous.updated_at !== fields(form, "version")) withNote(back, "stale");
  let image;
  try {
    image = kind === "popup" ? await saveSiteImage(form.get("image"), "banner") : null;
  } catch {
    withNote(back, "siteImage");
  }
  const imageKey = kind === "popup" ? image || (!form.has("removeImage") && previous?.image_key) || null : null;
  const values = [kind, title, body, link, imageKey, start, end, Number(form.has("publish")), timestamp()];
  const result = key
    ? await DB.prepare("UPDATE site_banners SET kind=?,title=?,body=?,link=?,image_key=?,starts_at=?,ends_at=?,published=?,updated_at=? WHERE id=? AND updated_at=?").bind(...values, key, previous.updated_at).run()
    : await DB.prepare("INSERT INTO site_banners(kind,title,body,link,image_key,starts_at,ends_at,published,updated_at,id) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(...values, id()).run();
  withNote(result.meta.changes ? managementUrl("banners") : back, result.meta.changes ? "saved" : "stale");
}

async function hide(form) {
  "use server";
  await requireStaff();
  const { DB } = await portalEnv();
  await DB.prepare("UPDATE site_banners SET published=0,updated_at=? WHERE id=?").bind(timestamp(), fields(form, "id")).run();
  withNote(managementUrl("banners"), "saved");
}

export default async function Banners({ db, query }) {
  const { results } = await db.prepare("SELECT * FROM site_banners ORDER BY updated_at DESC").all();
  const banner = typeof query.edit === "string" ? results.find((row) => row.id === query.edit) : null;
  const now = timestamp();
  return (
    <>
      <section className="box">
        <h2>{banner ? "배너 수정" : "새 배너 등록"}</h2>
        {banner && <Link href={managementUrl("banners")}>새 배너 등록</Link>}
        <form action={save} className="stack" key={banner?.id || "new"}>
          <input type="hidden" name="id" value={banner?.id || ""} />
          <input type="hidden" name="version" value={banner?.updated_at || ""} />
          <Field title="표시 방식">
            <select name="kind" defaultValue={banner?.kind || "popup"}>
              <option value="popup">팝업 배너</option>
              <option value="notice">메인 화면 알림 배너</option>
            </select>
          </Field>
          <Field title="제목 (팝업은 관리용)" name="title" required maxLength={120} defaultValue={banner?.title} />
          <Field title="안내 문구">
            <textarea name="body" rows={4} maxLength={1500} defaultValue={banner?.body} />
          </Field>
          <Field title="연결 주소 (선택)" name="link" placeholder="/news/notices 또는 https://" maxLength={1000} defaultValue={banner?.link} />
          <Field title="팝업 이미지 (선택, PNG·JPG·WebP, 최대 2MB)" name="image" type="file" accept="image/png,image/jpeg,image/webp" />
          {banner?.image_key && <>
            <BannerPreview banner={banner} />
            <label><input type="checkbox" name="removeImage" /> 기존 이미지 지우기</label>
          </>}
          <div className="pair">
            <Field title="노출 시작 (한국 시간, 선택)" name="start" type="datetime-local" defaultValue={formTime(banner?.starts_at)} />
            <Field title="노출 종료 (한국 시간, 선택)" name="end" type="datetime-local" defaultValue={formTime(banner?.ends_at)} />
          </div>
          <label><input type="checkbox" name="publish" defaultChecked={Boolean(banner?.published)} /> 홈페이지에 공개</label>
          <div><button>배너 저장</button></div>
        </form>
      </section>
      <section className="box">
        <h2>등록된 배너</h2>
        {results.length ? <ul className="rows">{results.map((row) => (
          <li key={row.id}>
            <strong>{row.title}</strong>
            {row.image_key && <BannerPreview banner={row} />}
            <p className="muted">
              {row.kind === "popup" ? "팝업" : "알림"} · {
                !row.published ? "비공개" : row.ends_at && row.ends_at <= now ? "노출 종료"
                  : row.starts_at && row.starts_at > now ? "노출 예정" : "노출 중"}
              {row.starts_at && " · 시작 " + dateKR(row.starts_at)}
              {row.ends_at && " · 종료 " + dateKR(row.ends_at)}
            </p>
            <div className="actions">
              <Link href={managementUrl("banners", { edit: row.id })}>수정</Link>
              {Boolean(row.published) && <form action={hide}>
                <input type="hidden" name="id" value={row.id} />
                <button className="secondary">비공개로 전환</button>
              </form>}
            </div>
          </li>
        ))}</ul> : <Empty>등록된 배너가 없습니다.</Empty>}
      </section>
    </>
  );
}

function BannerPreview({ banner }) {
  return <img className="memberBannerPreview"
    src={"/api/site-media/banner-preview/" + banner.id}
    alt={banner.title + " 이미지 미리보기"} loading="lazy" />;
}
