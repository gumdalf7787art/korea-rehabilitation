import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronDown, CircleHelp, ShieldCheck } from "lucide-react";
import { currentMember } from "../../../lib/portal";
import { signupConsentVersion, signupDataNotice, signupTerms } from "../../../lib/member-consent";
import { join } from "../actions";
import { Field, Note } from "../ui";
import JoinForm from "./join-form";
import "./join.css";

export const metadata = { title: "회원가입" };

function SignupPolicy({ title, entries, children }) {
  return (
    <details className="joinPolicy" name="signup-policies">
      <summary>
        <span>{title}</span>
        <ChevronDown size={17} aria-hidden="true" />
      </summary>
      <div className="joinPolicyBody">
        <dl>
          {entries.map(([label, text]) => (
            <div key={label}><dt>{label}</dt><dd>{text}</dd></div>
          ))}
        </dl>
        {children}
      </div>
    </details>
  );
}

export default async function Join({ searchParams }) {
  if (await currentMember()) redirect("/member");
  const { note } = await searchParams;

  return (
    <main className="portal joinPage">
      <header className="joinTitle">
        <h1>회원가입</h1>
        <p>대한재활의학과의사회 회원 서비스를 이용하려면 가입을 신청해 주세요.</p>
      </header>
      <Note code={note} />
      <div className="joinLayout">
        <JoinForm action={join}>
          <input name="consent_version" type="hidden" value={signupConsentVersion} />
          <section className="joinSection" aria-labelledby="join-account">
            <h2 id="join-account">계정 정보</h2>
            <div className="joinFields">
              <Field title="이름" name="name" required maxLength={50} autoComplete="name" />
              <Field title="로그인 이메일" name="email" type="email" required maxLength={254} autoComplete="email" />
              <Field title="비밀번호 (10자 이상)" name="password" type="password" required minLength={10} maxLength={128} autoComplete="new-password" />
              <Field title="비밀번호 확인" name="password_confirmation" type="password" required minLength={10} maxLength={128} autoComplete="new-password" />
            </div>
          </section>
          <section className="joinSection" aria-labelledby="join-membership">
            <h2 id="join-membership">회원 자격 확인</h2>
            <div className="joinFields">
              <Field title="소속 의료기관" name="organization" required maxLength={120} autoComplete="organization" />
              <Field title="의사면허번호" name="license" required pattern="[0-9]{1,10}" maxLength={10} inputMode="numeric" aria-describedby="join-license-help" />
            </div>
            <p className="joinHelp" id="join-license-help">의사면허번호는 숫자만 입력해 주세요.</p>
          </section>
          <section className="joinSection" aria-labelledby="join-consents">
            <h2 id="join-consents">약관 및 개인정보</h2>
            <div className="joinConsents">
              <SignupPolicy title="홈페이지 이용약관 보기" entries={signupTerms} />
              <label className="joinCheck">
                <input name="terms_consent" value="agree" type="checkbox" required />
                <span>홈페이지 이용약관에 동의합니다. <b>(필수)</b></span>
              </label>
              <SignupPolicy title="개인정보 수집·이용 안내 보기" entries={signupDataNotice}>
                <Link href="/privacy" target="_blank" rel="noopener noreferrer">개인정보 처리 안내 (새 탭)</Link>
              </SignupPolicy>
              <label className="joinCheck">
                <input name="privacy_consent" value="agree" type="checkbox" required />
                <span>개인정보 수집·이용에 동의합니다. <b>(필수)</b></span>
              </label>
            </div>
          </section>
          <div className="joinActions">
            <p>이미 계정이 있으신가요? <Link href="/member/login">로그인</Link></p>
            <button type="submit">가입 신청</button>
          </div>
        </JoinForm>
        <aside className="joinGuide" aria-labelledby="join-guide">
          <ShieldCheck size={30} aria-hidden="true" />
          <h2 id="join-guide">가입 신청 후 안내</h2>
          <p>신청을 완료하면 마이페이지에서 승인 상태를 확인할 수 있습니다. 사무국은 면허 정보와 연회비 납부 내역을 확인한 뒤 정회원으로 승인합니다.</p>
          <div className="joinGuideContact">
            <CircleHelp size={18} aria-hidden="true" />
            <div><strong>가입·계정 문의</strong><a href="tel:15994897">사무국 1599-4897</a></div>
          </div>
        </aside>
      </div>
    </main>
  );
}
