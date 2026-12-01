import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronDown, CircleHelp, ShieldCheck } from "lucide-react";
import { currentMember } from "../../../lib/portal";
import { signupConsentVersion, signupDataNotice, signupMemberTypes, signupNotificationNotice, signupProfileNotice, signupTerms } from "../../../lib/member-consent";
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
        <p>대한재활의학과의사회 홈페이지에 가입하면 바로 회원 서비스를 이용할 수 있습니다.</p>
      </header>
      <Note code={note} />
      <div className="joinLayout">
        <JoinForm action={join}>
          <input name="consent_version" type="hidden" value={signupConsentVersion} />
          <section className="joinSection" aria-labelledby="join-account">
            <h2 id="join-account">계정 정보</h2>
            <div className="joinFields">
              <Field title="이름 (필수)" name="name" required maxLength={50} autoComplete="name" />
              <Field title="닉네임 (필수)" name="nickname" required maxLength={30} autoComplete="nickname" />
              <Field title="로그인 이메일 (필수)" name="email" type="email" required maxLength={254} autoComplete="email" />
              <Field title="휴대폰 번호 (필수)" name="mobile_phone" type="tel" required maxLength={20} autoComplete="tel-national" placeholder="010-1234-5678" />
            </div>
            <div className="joinFields">
              <Field title="비밀번호 (필수, 10자 이상)" name="password" type="password" required minLength={10} maxLength={128} autoComplete="new-password" />
              <Field title="비밀번호 확인 (필수)" name="password_confirmation" type="password" required minLength={10} maxLength={128} autoComplete="new-password" />
            </div>
          </section>
          <section className="joinSection" aria-labelledby="join-membership">
            <h2 id="join-membership">회원 분류 및 면허</h2>
            <div className="joinFields">
              <Field title="의사면허번호 (정회원·준회원 필수)" name="license" pattern="[0-9]{1,10}" maxLength={10} inputMode="numeric" aria-describedby="join-license-help" />
              <label className="field">
                회원 분류 (필수)
                <select name="membership_type" required defaultValue="general" aria-describedby="join-license-help">
                  <option value="" disabled>회원 분류를 선택해 주세요</option>
                  {Object.entries(signupMemberTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <Field title="전문의 번호" name="specialist_number" pattern="[0-9]{1,20}" maxLength={20} inputMode="numeric" aria-describedby="join-license-help" />
            </div>
            <p className="joinHelp" id="join-license-help">의사면허번호를 비워 두면 일반회원으로 가입됩니다. 면허번호를 입력한 경우 정회원 또는 준회원을 선택해 주세요. 정회원은 전문의 번호도 필요합니다.</p>
          </section>
          <section className="joinSection" aria-labelledby="join-affiliation">
            <h2 id="join-affiliation">병원 및 수련 정보 <small>(선택)</small></h2>
            <p className="joinHelp" id="join-profile-help">{signupProfileNotice}</p>
            <label className="joinCheck joinChoice">
              <input name="profile_consent" value="agree" type="checkbox" aria-describedby="join-profile-help" />
              <span>병원 및 수련 정보 수집·이용에 동의합니다.</span>
            </label>
            <div className="joinFields">
              <Field title="병원명" name="organization" maxLength={120} autoComplete="organization" />
              <Field title="병원 주소" name="hospital_address" maxLength={240} autoComplete="work street-address" />
              <Field title="출신학교" name="medical_school" maxLength={120} />
              <Field title="수련병원" name="training_hospital" maxLength={120} />
            </div>
          </section>
          <section className="joinSection" aria-labelledby="join-notifications">
            <h2 id="join-notifications">소식 받기 <small>(선택)</small></h2>
            <p className="joinHelp" id="join-notification-help">{signupNotificationNotice}</p>
            <label className="joinCheck joinChoice">
              <input name="email_opt_in" value="agree" type="checkbox" defaultChecked aria-describedby="join-notification-help" />
              <span>이메일로 받기</span>
            </label>
            <label className="joinCheck joinChoice">
              <input name="sms_opt_in" value="agree" type="checkbox" defaultChecked aria-describedby="join-notification-help" />
              <span>SMS로 받기</span>
            </label>
            <label className="joinCheck joinChoice">
              <input name="notification_consent" value="agree" type="checkbox" aria-describedby="join-notification-help" />
              <span>선택한 채널로 소식을 받는 데 동의합니다. (선택)</span>
            </label>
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
            <button type="submit">가입하기</button>
          </div>
        </JoinForm>
        <aside className="joinGuide" aria-labelledby="join-guide">
          <ShieldCheck size={30} aria-hidden="true" />
          <h2 id="join-guide">가입 후 이용 안내</h2>
          <p>가입 즉시 로그인되며 마이페이지에서 학술대회 등록과 연회비 내역을 확인할 수 있습니다.</p>
          <div className="joinGuideContact">
            <CircleHelp size={18} aria-hidden="true" />
            <div><strong>가입·계정 문의</strong><a href="tel:15994897">사무국 1599-4897</a></div>
          </div>
        </aside>
      </div>
    </main>
  );
}
