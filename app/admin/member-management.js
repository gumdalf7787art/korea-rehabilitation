import Link from "next/link";
import { ChartLine, ChevronRight, Download, Users, Wallet } from "lucide-react";
import { getMemberCounts, getMemberDuesTrend, getMemberRoster, memberReportYear, memberRosterColumns, memberRosterPageSize } from "../../lib/member-management";
import { dateKR, koreaYear, money, timestamp } from "../../lib/portal";
import { barobillSyncStatus } from "../../lib/barobill-sync";
import { Empty, Field } from "../member/ui";
import { confirmMemberDues } from "./actions";
import { managementUrl } from "./management-url";
import MemberDuesTrend from "./member-dues-trend";
import BarobillCheck from "./barobill-check";
import "./member-management.css";

const url = (params) => managementUrl("members", params);
const per = memberRosterPageSize;
const countLabel = (value) => value.toLocaleString("ko-KR") + "명";

function ManagementFields({ list, year }) {
  return <>
    <input type="hidden" name="view" value="manage" />
    <input type="hidden" name="tab" value="members" />
    <input type="hidden" name="list" value={list} />
    {year && <input type="hidden" name="year" value={year} />}
  </>;
}

function DuesForm({ member, year, list, search, page, currentYear }) {
  return <details className="memberDuesDetails">
    <summary>연회비 납부 확인</summary>
    <form action={confirmMemberDues} className="stack">
      <input type="hidden" name="member" value={member.id} />
      <input type="hidden" name="list" value={list} />
      <input type="hidden" name="reportYear" value={year} />
      <input type="hidden" name="q" value={search} />
      <input type="hidden" name="p" value={page} />
      <Field title="납부 연도" name="year" type="number" min={2000} max={currentYear + 1} defaultValue={year} required />
      <Field title="확인한 실납부 금액 (원)" name="amount" type="number" min={1} max={99999999} required />
      <button>연회비 납부 확인</button>
    </form>
  </details>;
}

function cellValue(value, type) {
  if (value == null || value === "") return "—";
  if (type === "date") return dateKR(value);
  if (type === "money") return money(value);
  return value;
}

async function MemberRoster({ db, list, year, search, page, currentYear }) {
  const members = await getMemberRoster(db, { year, paidOnly: list === "paid", search, offset: (page - 1) * per });
  const columns = memberRosterColumns(year);
  const pagingUrl = (p) => url({ list, year, p, ...(search && { q: search }) });
  const downloadUrl = "/api/admin/members/roster?" + new URLSearchParams({ list, year });
  return <section className="box" aria-labelledby="member-roster-title">
    <div className="memberAdminRosterHeader">
      <h2 id="member-roster-title">{list === "paid" ? `${year}년 연회비 납부 회원` : "전체 회원"}</h2>
      <a className="action memberAdminDownload" href={downloadUrl} download>
        <Download size={16} aria-hidden="true" /> {list === "paid" ? "납부 회원 엑셀 다운로드" : "전체 회원 엑셀 다운로드"}
      </a>
    </div>
    {members.length ? (
      <div className="memberAdminTableScroll" tabIndex={0} role="region" aria-label="회원 명부 표">
        <table className="memberAdminTable">
          <thead><tr><th scope="col">성명</th><th scope="col">연회비 관리</th>
            {columns.slice(1).map(([key, title]) => <th scope="col" key={key}>{title}</th>)}
          </tr></thead>
          <tbody>{members.slice(0, per).map((member) => <tr key={member.id}>
            <th scope="row">{member.name}</th>
            <td><DuesForm {...{ member, year, list, search, page, currentYear }} /></td>
            {columns.slice(1).map(([key, , , type]) => <td key={key}>{cellValue(member[key], type)}</td>)}
          </tr>)}</tbody>
        </table>
      </div>
    ) : <Empty>{search ? "검색 조건에 맞는 회원이 없습니다."
      : list === "paid" ? "이 연도에 확인된 연회비 납부 회원이 없습니다." : "가입 회원이 없습니다."}</Empty>}
    {(page > 1 || members.length > per) && <nav className="actions" aria-label="회원 목록 페이지">
      {page > 1 && <Link href={pagingUrl(page - 1)}>이전</Link>}
      <span>{page}페이지</span>
      {members.length > per && <Link href={pagingUrl(page + 1)}>다음</Link>}
    </nav>}
  </section>;
}

export default async function MemberManagement({ db, params, off }) {
  const year = memberReportYear(params.year);
  const currentYear = koreaYear();
  const search = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const list = ["paid", "trend"].includes(params.list) ? params.list : params.list === "all" || search ? "all" : "";
  const { total, paid } = await getMemberCounts(db, year);
  const trend = list === "trend";
  const lastYear = Math.max(currentYear, year);
  return <div className="memberAdmin">
    <nav className="memberAdminSummary" aria-label="회원 현황">
      <Link href={url({ list: "all", year })} aria-current={list === "all" ? "page" : undefined}>
        <span><Users size={20} aria-hidden="true" /> 전체 회원 보기</span>
        <strong>{countLabel(total)}</strong><ChevronRight size={18} aria-hidden="true" />
      </Link>
      <Link href={url({ list: "paid", year })} aria-current={list === "paid" ? "page" : undefined}>
        <span><Wallet size={20} aria-hidden="true" /> {year}년 연회비 납부 회원</span>
        <strong>{countLabel(paid)}</strong><ChevronRight size={18} aria-hidden="true" />
      </Link>
      <Link href={url({ list: "trend", year })} aria-current={trend ? "page" : undefined}>
        <span><ChartLine size={20} aria-hidden="true" /> 회원 변화 추이</span>
        <ChevronRight size={18} aria-hidden="true" />
      </Link>
    </nav>
    {!list && <BarobillCheck initialSync={await barobillSyncStatus(db)} />}
    {!trend && <section className="box memberAdminControls" aria-label="회원 검색 및 연회비 조회">
      <form action="/member" className="memberAdminControl">
        <ManagementFields list="paid" />
        <Field title="연회비 납부 연도">
          <select key={year} name="year" aria-label="연회비 납부 연도" defaultValue={year}>
            {Array.from({ length: lastYear - 1999 }, (_, i) => lastYear - i).map((option) => (
              <option key={option} value={option}>{option}년</option>
            ))}
          </select>
        </Field>
        <button>납부 회원 조회</button>
      </form>
      <form action="/member" className="memberAdminControl">
        <ManagementFields list={list || "all"} year={year} />
        <Field title="성명·닉네임·아이디·소속·연락처" name="q" defaultValue={search} maxLength={120} />
        <button>회원 검색</button>
        {search && <Link href={url({ list, year })}>검색 지우기</Link>}
      </form>
    </section>}
    {trend ? <MemberDuesTrend rows={await getMemberDuesTrend(db, currentYear, timestamp())} currentYear={currentYear} />
      : list && <MemberRoster {...{ db, list, year, search, currentYear }} page={off / per + 1} />}
  </div>;
}
