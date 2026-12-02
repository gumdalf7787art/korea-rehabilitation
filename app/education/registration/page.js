import Link from "next/link";
import { currentMember } from "../../../lib/portal";
import { conferenceRegistrationPage } from "../../../lib/site";
import { Frame } from "../../member/ui";
import LookupForm from "./lookup-form";
import "../../member/portal.css";
import "./registration.css";

export const metadata = { title: conferenceRegistrationPage.title, robots: { index: false, follow: true } };

export default async function RegistrationPage() {
  const member = await currentMember();
  const memberRegistrations = "/member?view=registrations";
  return (
    <Frame title={conferenceRegistrationPage.title} narrow
      description="신청할 때 입력한 성명과 휴대전화로 이전 학술대회 등록 내역까지 확인할 수 있습니다.">
      <LookupForm />
      <div className="box conferenceLookupMember">
        <p>회원은 마이페이지에서도 등록 및 입금 상태를 확인할 수 있습니다.</p>
        <Link className="action secondary" href={member ? memberRegistrations
          : "/member/login?next=" + encodeURIComponent(memberRegistrations)}>
          {member ? "마이페이지 등록 내역" : "로그인 후 확인"}
        </Link>
      </div>
    </Frame>
  );
}
