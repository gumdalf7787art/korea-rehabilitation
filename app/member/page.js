import Link from "next/link";
import { ArrowRight, CalendarDays, ChevronRight, CircleHelp, ClipboardList, FileText, LayoutDashboard, Library, LogOut, Pencil, ReceiptText, Settings, UserRound, Wallet } from "lucide-react";
import { dateKR, koreaYear, money, portalEnv, qualified, requireMember } from "../../lib/portal";
import { memberProfessionLabel, signupProfileNotice } from "../../lib/member-consent";
import { logout, updateProfile } from "./actions";
import { Empty, Field, Note, statusName } from "./ui";
import "./dashboard.css";

export const metadata = { title: "마이페이지" };

const views = {
  dashboard: { title: "대시보드", href: "/member", icon: LayoutDashboard },
  registrations: { title: "학술대회 등록 내역", href: "/member?view=registrations", icon: CalendarDays },
  dues: { title: "연회비 납부 내역", href: "/member?view=dues", icon: Wallet },
  profile: { title: "내 정보", href: "/member?view=profile", icon: UserRound },
  edit: { title: "회원 정보 수정", href: "/member?view=edit", icon: Pencil },
};

function MemberNavLink({ href, title, icon: Icon, current }) {
  return (
    <Link href={href} className="memberNavLink" aria-current={current ? "page" : undefined}>
      <Icon size={18} aria-hidden="true" /><span>{title}</span>
    </Link>
  );
}

function MemberSidebar({ member, view }) {
  const profession = memberProfessionLabel(member);
  return (
    <aside className="memberSidebar" aria-label="회원 정보와 메뉴">
      <section className="memberIdentity" aria-labelledby="member-sidebar-title">
        <h2 id="member-sidebar-title">회원 정보</h2>
        <div className="memberIdentityName">
          <span className="memberInitial" aria-hidden="true">{Array.from(member.name.trim())[0] || "회"}</span>
          <div><strong>{member.name} 회원님</strong><span>{profession || "의사회 회원"}</span></div>
        </div>
        <dl>
          <div><dt>아이디</dt><dd>{member.username || "이메일 계정"}</dd></div>
          <div><dt>닉네임</dt><dd>{member.nickname || "미등록"}</dd></div>
          <div><dt>소속</dt><dd>{member.organization || "미등록"}</dd></div>
          {member.specialty && <div><dt>과 분류</dt><dd>{member.specialty}</dd></div>}
        </dl>
        <Link className="memberIdentityLink" href={views.profile.href}>
          전체 회원 정보 <ChevronRight size={16} aria-hidden="true" />
        </Link>
      </section>
      <nav className="memberNav" aria-label="마이페이지 메뉴">
        {["dashboard", "registrations", "dues"].map((key) => (
          <MemberNavLink key={key} {...views[key]} current={view === key} />
        ))}
        <div className="memberNavSecondary">
          {["profile", "edit"].map((key) => (
            <MemberNavLink key={key} {...views[key]} current={view === key} />
          ))}
          <MemberNavLink href="/member/documents" title="회원 자료" icon={Library} />
          <MemberNavLink href="/member/consult" title="내 상담" icon={CircleHelp} />
          {member.role === "staff" && <MemberNavLink href="/admin" title="사무국 관리" icon={Settings} />}
        </div>
      </nav>
      <form className="memberSignOut" action={logout}>
        <button type="submit"><LogOut size={17} aria-hidden="true" />로그아웃</button>
      </form>
    </aside>
  );
}

function DashboardPanel({ title, href, children }) {
  return (
    <section className="memberPanel">
      <div className="memberPanelHead">
        <h2>{title}</h2>
        {href && <Link href={href} aria-label={title + " 전체 보기"}>전체 보기 <ArrowRight size={15} aria-hidden="true" /></Link>}
      </div>
      {children}
    </section>
  );
}

function RegistrationRows({ rows }) {
  if (!rows.length) return <Empty>신청한 학술대회가 없습니다.</Empty>;
  return (
    <ul className="memberHistory">
      {rows.map((row) => (
        <li key={row.id}>
          <div>
            <Link className="memberRecordTitle" href={"/member/events/" + row.event_id}>{row.title}</Link>
            <p>{dateKR(row.starts_at)} · {row.fee === 0 ? "무료" : row.paid_at ? "입금 확인" : "등록비 " + money(row.fee)}</p>
            {row.status === "registered" && (row.paid_at || row.attended_at) && (
              <div className="memberReceiptLinks">
                {row.paid_at && <Link href={"/member/receipt/event/" + row.id}>등록비 납부확인서</Link>}
                {row.attended_at && <Link href={"/member/receipt/attend/" + row.id}>참가확인서</Link>}
              </div>
            )}
          </div>
          <span className="memberStatus" data-status={row.status}>{statusName[row.status]}</span>
        </li>
      ))}
    </ul>
  );
}

function PaymentRows({ rows }) {
  if (!rows.length) return <Empty>확인된 연회비 납부 내역이 없습니다.</Empty>;
  return (
    <ul className="memberHistory">
      {rows.map((row) => (
        <li key={row.id}>
          <div><strong className="memberRecordTitle">{row.year}년 연회비</strong><p>{money(row.amount)} · {dateKR(row.paid_at)}</p></div>
          <Link className="memberReceiptLink" href={"/member/receipt/dues/" + row.id}><FileText size={15} aria-hidden="true" />납부확인서</Link>
        </li>
      ))}
    </ul>
  );
}

function SummaryCard({ title, value, detail, href, icon: Icon, primary }) {
  return (
    <Link href={href} className={primary ? "memberSummary memberSummaryPrimary" : "memberSummary"}>
      <span className="memberSummaryTitle">{title}<Icon size={19} aria-hidden="true" /></span>
      <strong>{value}</strong>
      <span className="memberSummaryDetail">{detail}<ArrowRight size={15} aria-hidden="true" /></span>
    </Link>
  );
}

function Dashboard({ registrations, dues, saved, watching, year }) {
  const registered = registrations.filter((row) => row.status === "registered");
  const currentDues = dues.find((row) => row.year === year);
  return (
    <>
      <div className="memberSummaries">
        <SummaryCard title={year + "년 연회비"} value={currentDues ? "납부 완료" : "납부 내역 없음"}
          detail={currentDues ? money(currentDues.amount) : "연회비 내역 확인"} href={views.dues.href} icon={Wallet} primary />
        <SummaryCard title="학술대회 등록" value={registered.length + "건"} detail="등록 내역 확인"
          href={views.registrations.href} icon={CalendarDays} />
        <SummaryCard title="참가확인서" value={registered.filter((row) => row.attended_at).length + "건"}
          detail="참가 내역 확인" href={views.registrations.href} icon={ReceiptText} />
      </div>
      <DashboardPanel title="최근 학술대회 등록" href={views.registrations.href}>
        <RegistrationRows rows={registrations.slice(0, 4)} />
      </DashboardPanel>
      <DashboardPanel title="최근 연회비 납부" href={views.dues.href}>
        <PaymentRows rows={dues.slice(0, 3)} />
      </DashboardPanel>
      {saved.length > 0 && (
        <DashboardPanel title="저장한 자료">
          <ul className="memberHistory">{saved.map((file) => (
            <li key={file.id}><Link href={"/member/reading/" + file.id}>{file.name}</Link></li>
          ))}</ul>
        </DashboardPanel>
      )}
      {watching.length > 0 && (
        <DashboardPanel title="이어볼 강의">
          <ul className="memberHistory">{watching.map((file) => (
            <li key={file.id}><Link href={"/member/reading/" + file.id}>{file.name}</Link>
              <span className="muted">{Math.floor(file.seconds / 60)}분 {file.seconds % 60}초</span></li>
          ))}</ul>
        </DashboardPanel>
      )}
    </>
  );
}

function ProfileDetails({ member, profile }) {
  const fields = [
    ["이름", member.name], ["아이디", member.username], ["닉네임", member.nickname],
    ["연락용 이메일", member.email], ["휴대폰 번호", profile.mobile_phone],
    ["회원 분류", memberProfessionLabel(member)], ["과 분류", member.specialty],
    ["의사면허번호", profile.license_number], ["전문의 번호", profile.specialist_number],
    ["병원명", member.organization], ["병원 주소", profile.hospital_address],
    ["출신학교", profile.medical_school], ["수련병원", profile.training_hospital],
  ];
  return (
    <DashboardPanel title="회원 정보">
      <dl className="memberProfile">
        {fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "미등록"}</dd></div>)}
      </dl>
      <div className="actions memberProfileActions"><Link className="action" href={views.edit.href}>회원 정보 수정</Link></div>
    </DashboardPanel>
  );
}

function ProfileEdit({ member, profile }) {
  return (
    <DashboardPanel title="수정할 정보">
      <form className="memberEditForm" action={updateProfile}>
        <div className="memberEditFields">
          <Field title="닉네임" name="nickname" defaultValue={member.nickname ?? ""} maxLength={30} required />
          <Field title="휴대폰 번호" name="mobile_phone" type="tel" autoComplete="tel-national"
            defaultValue={profile.mobile_phone ?? ""} maxLength={20} required={Boolean(profile.mobile_phone)} />
          <Field title="병원명" name="organization" defaultValue={member.organization} maxLength={120} />
          <Field title="병원 주소" name="hospital_address" defaultValue={profile.hospital_address ?? ""} maxLength={240} />
          <Field title="출신학교" name="medical_school" defaultValue={profile.medical_school ?? ""} maxLength={120} />
          <Field title="수련병원" name="training_hospital" defaultValue={profile.training_hospital ?? ""} maxLength={120} />
        </div>
        <p className="muted">{signupProfileNotice}</p>
        <div className="actions"><button type="submit">저장</button><Link className="action secondary" href={views.profile.href}>취소</Link></div>
      </form>
    </DashboardPanel>
  );
}

export default async function MyPage({ searchParams }) {
  const member = await requireMember();
  const { DB } = await portalEnv();
  const { view: requested, note } = await searchParams;
  const view = typeof requested === "string" && Object.hasOwn(views, requested) ? requested : "dashboard";
  const year = koreaYear();
  const memberId = member.id;
  const registrationQuery = DB.prepare(`SELECT r.id,r.event_id,r.status,r.fee,r.paid_at,r.attended_at,e.title,e.starts_at
    FROM registrations r JOIN events e ON e.id=r.event_id WHERE r.member_id=? ORDER BY e.starts_at DESC`).bind(memberId);
  const duesQuery = DB.prepare("SELECT id,year,amount,paid_at FROM dues WHERE member_id=? ORDER BY year DESC").bind(memberId);
  let content;
  if (view === "profile" || view === "edit") {
    const profile = await DB.prepare(`SELECT mobile_phone,hospital_address,medical_school,training_hospital,specialist_number,
      CASE WHEN membership_type='general' THEN NULL ELSE license_number END AS license_number
      FROM members WHERE id=?`).bind(memberId).first() ?? {};
    content = view === "profile" ? <ProfileDetails member={member} profile={profile} /> : <ProfileEdit member={member} profile={profile} />;
  } else if (view === "registrations") {
    content = <DashboardPanel title="전체 등록 내역"><RegistrationRows rows={(await registrationQuery.all()).results} /></DashboardPanel>;
  } else if (view === "dues") {
    content = <DashboardPanel title="연도별 납부 내역"><PaymentRows rows={(await duesQuery.all()).results} /></DashboardPanel>;
  } else {
    const [registrations, dues, saved, watching] = await DB.batch([
      registrationQuery, duesQuery,
      DB.prepare("SELECT f.id,f.name FROM saved_files s JOIN files f ON f.id=s.file_id WHERE s.member_id=? AND (f.access='public' OR ?=1) ORDER BY s.saved_at DESC LIMIT 50").bind(memberId, Number(qualified(member))),
      DB.prepare("SELECT f.id,f.name,w.seconds FROM watch_progress w JOIN files f ON f.id=w.file_id WHERE w.member_id=? AND w.seconds>0 AND (f.access='public' OR ?=1) ORDER BY w.updated_at DESC LIMIT 10").bind(memberId, Number(qualified(member))),
    ]);
    content = <Dashboard registrations={registrations.results} dues={dues.results} saved={saved.results} watching={watching.results} year={year} />;
  }
  return (
    <main className="portal memberWorkspace">
      <div className="memberWorkspaceGrid">
        <MemberSidebar member={member} view={view} />
        <div className="memberWorkspaceContent">
          <header className="memberWorkspaceHeading">
            <div><h1>{views[view].title}</h1>{view === "dashboard" && <p>{member.name} 회원님의 학술대회 등록과 연회비 현황을 확인하세요.</p>}</div>
            {view === "dashboard" && <Link className="memberCalendarLink" href="/education/calendar"><ClipboardList size={17} aria-hidden="true" />학술대회 일정</Link>}
          </header>
          <Note code={note} />
          {content}
        </div>
      </div>
    </main>
  );
}
