import Link from "next/link";
import { redirect } from "next/navigation";
import Management, { primaryManagement } from "../admin/management";
import { managementUrl } from "../admin/management-url";

const managementSections = {
  ...primaryManagement,
  consult: "문의 답변",
  files: "게시 자료",
  members: "회원·연회비 관리",
  clinics: "병의원 명부 관리",
};
import { ArrowRight, CalendarDays, ClipboardCheck, LayoutDashboard, LogOut, Pencil, Search, Settings, UserRound, Wallet } from "lucide-react";
import { dateKR, koreaYear, money, portalEnv, requireMember } from "../../lib/portal";
import { memberProfessionLabel, signupProfileNotice } from "../../lib/member-consent";
import { canIssueEventReceipt } from "../../lib/event-payment";
import { logout, updateProfile } from "./actions";
import { Empty, Field, Note, statusName } from "./ui";
import { DuesReceipt, EventReceipt, receiptDay } from "./receipt/payment-receipt";
import MemberRecordDialog from "./receipt/member-record-dialog";
import WithdrawDialog from "./withdraw-dialog";
import InternalApprovals from "./internal-approvals";
import { approvalAccess, approvalPath, approvalSearchPath } from "../../lib/internal-approvals";
import "./dashboard.css";

export const metadata = { title: "마이페이지" };

const views = {
  dashboard: { title: "마이페이지", href: "/member", icon: LayoutDashboard },
  registrations: { title: "학술대회 등록 내역", href: "/member?view=registrations", icon: CalendarDays },
  dues: { title: "연회비 납부 내역", href: "/member?view=dues", icon: Wallet },
  profile: { title: "내 정보", href: "/member?view=profile", icon: UserRound },
  edit: { title: "회원 정보 수정", href: "/member?view=edit", icon: Pencil },
  approvals: { title: "내부 결재", href: approvalPath, icon: ClipboardCheck },
};

function MemberNavLink({ href, title, icon: Icon, current }) {
  return (
    <Link href={href} className="memberNavLink" aria-current={current ? "page" : undefined}>
      <Icon size={18} aria-hidden="true" /><span>{title}</span>
    </Link>
  );
}

function MemberSidebar({ member, view, tab, approvals, approvalTab }) {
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
      </section>
      <nav className="memberNav" aria-label="마이페이지 메뉴">
        {["dashboard", "registrations", "dues"].map((key) => (
          <MemberNavLink key={key} {...views[key]} current={view === key} />
        ))}
        <div className="memberNavSecondary">
          {["profile", "edit"].map((key) => (
            <MemberNavLink key={key} {...views[key]} current={view === key} />
          ))}
          {member.role === "staff" && (
            <div className="memberNavSecondary">
              <h2 className="memberManagementLabel">관리 메뉴</h2>
              {Object.entries(primaryManagement).map(([key, title]) => (
                <MemberNavLink key={key} href={managementUrl(key)} title={title}
                  current={view === "manage" && (tab === key || (key === "boards" && ["consult", "files"].includes(tab)))} icon={Settings} />
              ))}
              <MemberNavLink href={managementUrl("members")} title={managementSections.members}
                current={view === "manage" && tab === "members"} icon={UserRound} />
              <MemberNavLink href={managementUrl("clinics")} title={managementSections.clinics}
                current={view === "manage" && tab === "clinics"} icon={Settings} />
            </div>
          )}
          {approvals && <div className="memberNavSecondary">
            <h2 className="memberManagementLabel">내부 결재</h2>
            <MemberNavLink {...views.approvals} title="문서 결재" current={view === "approvals" && approvalTab !== "search"} />
            <MemberNavLink href={approvalSearchPath} title="문서 검색" icon={Search} current={view === "approvals" && approvalTab === "search"} />
          </div>}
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

function RegistrationDetails({ row, member, registrationStatus, paymentStatus }) {
  const fields = [
    ["신청자", (row.applicant_details ? JSON.parse(row.applicant_details).name : null) || member.name],
    ["대회 일정", dateKR(row.starts_at)],
    ["등록 일시", dateKR(row.created_at) + " (한국 시간)"],
    ["신청 상태", registrationStatus],
    ["등록비", money(row.fee)],
    ["납부 상태", paymentStatus],
  ];
  if (row.registration_category) fields.splice(1, 0, ["등록 구분", row.registration_category]);
  if (row.paid_at) fields.push(["입금 확인일", receiptDay(row.paid_at)]);
  return (
    <section className="paymentReceipt" aria-label="등록 상세 정보">
      <h2>{row.title}</h2>
      <dl>
        {fields.map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
    </section>
  );
}

function RegistrationRows({ rows, member }) {
  if (!rows.length) return <Empty>신청한 학술대회가 없습니다.</Empty>;
  return (
    <ul className="memberHistory">
      {rows.map((row) => {
        const registered = row.status === "registered";
        const hasFee = row.fee > 0;
        const hasReceipt = canIssueEventReceipt(row);
        const unpaid = registered && hasFee && !row.paid_at;
        const registrationStatus = registered ? "등록 완료" : statusName[row.status];
        const paymentStatus = !registered ? "해당 없음" : !hasFee ? "납부 대상 아님" : unpaid ? "입금 전" : "입금 확인";
        const status = registered && hasFee ? paymentStatus : registrationStatus;
        const receiptUnavailable = hasReceipt ? undefined : unpaid
          ? "입금이 확인되면 영수증을 출력할 수 있습니다."
          : registered && !hasFee ? "납부한 금액이 없어 발급된 영수증이 없습니다."
            : "이 신청 건에 발급된 영수증이 없습니다.";
        return (
          <li key={row.id} className="memberRegistrationRow">
            <div>
              <Link className="memberRecordTitle" href={"/member/events/" + row.event_id}>{row.title}</Link>
              <p>{dateKR(row.starts_at)}{row.fee > 0 && " · 등록비 " + money(row.fee)}</p>
            </div>
            <div className="memberRecordActions">
              <span className="memberStatus" data-status={unpaid ? "waiting" : row.status}>{status}</span>
              <MemberRecordDialog
                registration={<RegistrationDetails row={row} member={member} registrationStatus={registrationStatus} paymentStatus={paymentStatus} />}
                receipt={hasReceipt ? <EventReceipt member={member} payment={row} /> : null}
                receiptUnavailable={receiptUnavailable}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function PaymentRows({ rows, member }) {
  if (!rows.length) return <Empty>연회비 내역이 없습니다.</Empty>;
  return (
    <ul className="memberHistory">
      {rows.map((row) => {
        const paid = Boolean(row.paid_at);
        return (
          <li key={row.year} className="memberPaymentRow">
            <div>
              <strong className="memberRecordTitle">{row.year}{paid ? "년 연회비" : "년도 연회비"}{row.is_test ? " (테스트)" : ""}</strong>
              {paid && <p>{money(row.amount)} · {receiptDay(row.paid_at)}</p>}
            </div>
            <div className="memberRecordActions">
              <span className="memberStatus" data-status={paid ? "registered" : "unpaid"}>{paid ? "납부 완료" : "미납부"}</span>
              {paid && <MemberRecordDialog receipt={<DuesReceipt member={member} payment={row} />} />}
            </div>
          </li>
        );
      })}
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

function Dashboard({ registrations, dues, year, member }) {
  const registered = registrations.filter((row) => row.status === "registered");
  const currentDues = dues.find((row) => row.year === year);
  const currentDuesStatus = currentDues?.paid_at ? "납부 완료" : currentDues ? "미납부" : "납부 내역 없음";
  return (
    <>
      <div className="memberSummaries">
        <SummaryCard title={year + "년 연회비"} value={currentDuesStatus}
          detail={currentDues?.paid_at ? money(currentDues.amount) + (currentDues.is_test ? " · 테스트" : "") : "연회비 내역 확인"} href={views.dues.href} icon={Wallet} primary />
        <SummaryCard title="학술대회 등록" value={registered.length + "건"} detail="등록 내역 확인"
          href={views.registrations.href} icon={CalendarDays} />
      </div>
      <DashboardPanel title="최근 학술대회 등록" href={views.registrations.href}>
        <RegistrationRows rows={registrations.slice(0, 4)} member={member} />
      </DashboardPanel>
      <DashboardPanel title="최근 연회비 내역" href={views.dues.href}>
        <PaymentRows rows={dues.slice(0, 3)} member={member} />
      </DashboardPanel>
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
      <div className="actions memberProfileActions">
        <Link className="action" href={views.edit.href}>회원 정보 수정</Link>
        <WithdrawDialog />
      </div>
    </DashboardPanel>
  );
}

function ProfileEdit({ member, profile }) {
  return (
    <DashboardPanel title="수정할 정보">
      <form className="memberEditForm" action={updateProfile}>
        <div className="memberEditFields">
          <Field title="닉네임" name="nickname" defaultValue={member.nickname ?? ""} maxLength={30} required />
          <Field title="이메일" name="email" type="email" autoComplete="email" defaultValue={member.email} maxLength={254} required />
          <Field title="휴대폰 번호" name="mobile_phone" type="tel" autoComplete="tel-national"
            defaultValue={profile.mobile_phone ?? ""} maxLength={20} required={Boolean(profile.mobile_phone)} />
          <Field title="의사면허번호" name="license" inputMode="numeric" pattern="[0-9]{1,10}"
            defaultValue={profile.license_number ?? ""} maxLength={10} required={member.membership_type !== "general"} />
          <Field title="전문의 번호" name="specialist_number" inputMode="numeric" pattern="[0-9]{1,20}"
            defaultValue={profile.specialist_number ?? ""} maxLength={20} required={member.profession === "rehab"} />
          <Field title="병원명" name="organization" defaultValue={member.organization} maxLength={120} />
          <Field title="병원 주소" name="hospital_address" defaultValue={profile.hospital_address ?? ""} maxLength={240} />
          <Field title="출신학교" name="medical_school" defaultValue={profile.medical_school ?? ""} maxLength={120} />
          <Field title="수련병원" name="training_hospital" defaultValue={profile.training_hospital ?? ""} maxLength={120} />
        </div>
        {!member.username && <p className="muted">기존 이메일 계정은 변경한 이메일로 로그인합니다.</p>}
        <p className="muted">{signupProfileNotice}</p>
        <div className="actions"><button type="submit">저장</button><Link className="action secondary" href={views.profile.href}>취소</Link></div>
      </form>
    </DashboardPanel>
  );
}

export default async function MyPage({ searchParams }) {
  const member = await requireMember();
  const { DB } = await portalEnv();
  const query = await searchParams;
  const { view: requested, note } = query;
  const tab = typeof query.tab === "string" && Object.hasOwn(managementSections, query.tab) ? query.tab : "banners";
  const approvals = await approvalAccess(DB, member);
  if (requested === "manage" && member.role !== "staff") redirect("/member?note=forbidden");
  if (requested === "approvals" && !approvals.visible) redirect("/member?note=forbidden");
  const view = requested === "manage" || (typeof requested === "string" && Object.hasOwn(views, requested)) ? requested : "dashboard";
  const year = koreaYear();
  const memberId = member.id;
  const registrationQuery = DB.prepare(`SELECT r.id,r.event_id,r.status,r.fee,r.paid_at,r.created_at,r.applicant_details,r.registration_category,e.title,e.starts_at,e.is_test
    FROM registrations r JOIN events e ON e.id=r.event_id WHERE r.member_id=? ORDER BY e.starts_at DESC`).bind(memberId);
  const duesQuery = DB.prepare(`
    SELECT id,year,amount,paid_at,confirmed_at,is_test FROM member_dues_records WHERE member_id=?1
    UNION ALL
    SELECT NULL,u.year,NULL,NULL,NULL,0 FROM unpaid_dues u
    WHERE u.member_id=?1 AND NOT EXISTS (
      SELECT 1 FROM member_dues_records d WHERE d.member_id=u.member_id AND d.year=u.year
    )
    ORDER BY year DESC
  `).bind(memberId);
  let content;
  if (view === "manage") {
    content = <Management tab={tab} query={query} />;
  } else if (view === "approvals") {
    content = <InternalApprovals db={DB} member={member} access={approvals} query={query} />;
  } else if (view === "profile" || view === "edit") {
    const profile = await DB.prepare(`SELECT mobile_phone,hospital_address,medical_school,training_hospital,specialist_number,
      CASE WHEN license_number NOT LIKE 'unlicensed:%' THEN license_number END AS license_number
      FROM members WHERE id=?`).bind(memberId).first() ?? {};
    content = view === "profile" ? <ProfileDetails member={member} profile={profile} /> : <ProfileEdit member={member} profile={profile} />;
  } else if (view === "registrations") {
    content = <DashboardPanel title="전체 등록 내역"><RegistrationRows rows={(await registrationQuery.all()).results} member={member} /></DashboardPanel>;
  } else if (view === "dues") {
    content = <DashboardPanel title="연도별 납부 내역"><PaymentRows rows={(await duesQuery.all()).results} member={member} /></DashboardPanel>;
  } else {
    const [registrations, dues] = await DB.batch([registrationQuery, duesQuery]);
    content = <Dashboard registrations={registrations.results} dues={dues.results} year={year} member={member} />;
  }
  return (
    <main className="portal memberWorkspace">
      <div className="memberWorkspaceGrid">
        <MemberSidebar member={member} view={view} tab={tab} approvals={approvals.visible} approvalTab={query.approvalTab} />
        <div className="memberWorkspaceContent">
          <header className="memberWorkspaceHeading">
            <h1>{view === "manage" ? (["files", "consult"].includes(tab) ? primaryManagement.boards : managementSections[tab]) : views[view].title}</h1>
            {view === "dashboard" && <p>{member.name} 회원님의 학술대회 등록과 연회비 현황을 확인하세요.</p>}
          </header>
          {view !== "manage" && <Note code={note} />}
          {content}
        </div>
      </div>
    </main>
  );
}
