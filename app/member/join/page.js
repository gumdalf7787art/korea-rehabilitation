import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { currentMember } from "../../../lib/portal";
import { signupConsentVersion, signupDataNotice, signupMinPasswordLength, signupNotificationNotice, signupPasswordHint, signupProfileNotice, signupProfessions, signupSpecialties, signupTerms } from "../../../lib/member-consent";
import { join } from "../actions";
import { Field, Note } from "../ui";
import JoinForm from "./join-form";
import UsernameField from "./username-field";
import "./join.css";

export const metadata = { title: "회원가입" };

function RequiredMark() {
  return <span className="joinRequired" aria-hidden="true">*</span>;
}

function RequiredField({ title, ...props }) {
  return <Field title={<span>{title} <RequiredMark /></span>} required {...props} />;
}

function LiveRequiredField({ title, name, error, descriptionId, ...props }) {
  const errorId = `join-${name}-error`;
  return (
    <RequiredField title={title}>
      <input name={name} required aria-describedby={[descriptionId, errorId].filter(Boolean).join(" ")} {...props} />
      <small className="joinLiveError" id={errorId}>{error}</small>
    </RequiredField>
  );
}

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
        <p><span className="joinRequired">*</span> 표시는 필수사항입니다.</p>
      </header>
      <Note code={note} />
      <JoinForm action={join}>
        <input name="consent_version" type="hidden" value={signupConsentVersion} />
        <section className="joinSection" aria-labelledby="join-account">
          <h2 id="join-account">계정 정보</h2>
          <div className="joinFields">
            <UsernameField />
            <RequiredField title="이름" name="name" maxLength={50} autoComplete="name" />
            <RequiredField title="닉네임" name="nickname" maxLength={30} autoComplete="nickname" />
            <LiveRequiredField title="연락용 이메일" name="email" type="email" maxLength={254} autoComplete="email"
              error="이메일 주소 형식을 확인해 주세요. 예: name@example.com" />
            <RequiredField title="휴대폰 번호" name="mobile_phone" type="tel" maxLength={20} autoComplete="tel-national" placeholder="010-1234-5678" />
            <LiveRequiredField title="비밀번호" name="password" type="password" minLength={signupMinPasswordLength} maxLength={128}
              autoComplete="new-password" descriptionId="join-password-help" error="영문과 숫자를 포함해 8자 이상 입력해 주세요." />
            <LiveRequiredField title="비밀번호 확인" name="password_confirmation" type="password" minLength={signupMinPasswordLength} maxLength={128}
              autoComplete="new-password" error="비밀번호가 일치하지 않습니다." />
          </div>
          <p className="joinHelp" id="join-password-help">{signupPasswordHint}</p>
        </section>
        <section className="joinSection" aria-labelledby="join-membership">
          <h2 id="join-membership">회원 분류 및 면허</h2>
          <div className="joinFields">
            <Field title={<span>의사면허번호 <span className="joinQualifier">의사는 필수</span></span>} name="license" pattern="[0-9]{1,10}" maxLength={10} inputMode="numeric" aria-describedby="join-license-help" />
            <label className="field">
              <span>회원 분류 <RequiredMark /></span>
              <select name="profession" required defaultValue="non_physician" aria-describedby="join-license-help">
                <option value="" disabled>회원 분류를 선택해 주세요</option>
                {Object.entries(signupProfessions).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="field joinSpecialty">
              <span>과 분류 <span className="joinQualifier joinSpecialtyRequired">타과 전문의 필수</span></span>
              <select name="specialty" defaultValue="">
                <option value="">전문과목을 선택해 주세요</option>
                {signupSpecialties.map((specialty) => <option key={specialty} value={specialty}>{specialty}</option>)}
              </select>
            </label>
            <Field title={<span>전문의 번호 <span className="joinQualifier">재활의학과 전문의 필수</span></span>} name="specialist_number" pattern="[0-9]{1,20}" maxLength={20} inputMode="numeric" aria-describedby="join-license-help" />
          </div>
          <p className="joinHelp" id="join-license-help">의사면허번호를 비워 두면 비의사로 가입됩니다.</p>
        </section>
        <section className="joinSection" aria-labelledby="join-affiliation">
          <h2 id="join-affiliation">병원 및 수련 정보 <small>(선택)</small></h2>
          <div className="joinFields">
            <Field title="병원명" name="organization" maxLength={120} autoComplete="organization" />
            <Field title="병원 주소" name="hospital_address" maxLength={240} autoComplete="work street-address" />
            <Field title="출신학교" name="medical_school" maxLength={120} />
            <Field title="수련병원" name="training_hospital" maxLength={120} />
          </div>
          <p className="joinHelp">{signupProfileNotice}</p>
        </section>
        <section className="joinSection" aria-labelledby="join-notifications">
          <h2 id="join-notifications">소식 받기 <small>(선택)</small></h2>
          <p className="joinHelp" id="join-notification-help">{signupNotificationNotice}</p>
          <div className="joinChoices">
            <label className="joinCheck">
              <input name="email_opt_in" value="agree" type="checkbox" defaultChecked aria-describedby="join-notification-help" />
              <span>이메일 받기</span>
            </label>
            <label className="joinCheck">
              <input name="sms_opt_in" value="agree" type="checkbox" defaultChecked aria-describedby="join-notification-help" />
              <span>SMS 받기</span>
            </label>
          </div>
        </section>
        <section className="joinSection" aria-labelledby="join-consents">
          <h2 id="join-consents">약관 및 개인정보</h2>
          <div className="joinConsents">
            <SignupPolicy title="홈페이지 이용약관 보기" entries={signupTerms} />
            <label className="joinCheck">
              <input name="terms_consent" value="agree" type="checkbox" required />
              <span>홈페이지 이용약관에 동의합니다. <RequiredMark /></span>
            </label>
            <SignupPolicy title="개인정보 수집·이용 안내 보기" entries={signupDataNotice}>
              <Link href="/privacy" target="_blank" rel="noopener noreferrer">개인정보 처리 안내 (새 탭)</Link>
            </SignupPolicy>
            <label className="joinCheck">
              <input name="privacy_consent" value="agree" type="checkbox" required />
              <span>개인정보 수집·이용에 동의합니다. <RequiredMark /></span>
            </label>
          </div>
        </section>
        <div className="joinActions">
          <p>이미 계정이 있으신가요? <Link href="/member/login">로그인</Link></p>
          <button type="submit">가입하기</button>
        </div>
      </JoinForm>
    </main>
  );
}
