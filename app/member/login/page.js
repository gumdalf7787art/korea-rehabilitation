import Link from "next/link";
import { redirect } from "next/navigation";
import { currentMember, safeNext } from "../../../lib/portal";
import { login } from "../actions";
import { Frame, Field, Note } from "../ui";
export const metadata = { title: "회원 로그인" };
export default async function Login({ searchParams }) {
  const q = await searchParams,
    next = safeNext(q.next);
  const legacy = q.legacy === "1";
  const alternative = "/member/login?" + new URLSearchParams({ next, ...(!legacy ? { legacy: "1" } : {}) });
  if (await currentMember()) redirect(next);
  return (
    <Frame
      title={legacy ? "기존 계정 로그인" : "회원 로그인"}
      narrow
      description={legacy ? "아이디 없이 이메일로 가입한 기존 계정에 사용합니다." : undefined}
    >
      <Note code={q.note} />
      <form action={login} className="box stack">
        <input type="hidden" name="next" value={next} />
        {legacy && <input type="hidden" name="legacy" value="1" />}
        <Field
          title={legacy ? "이메일" : "아이디"}
          name={legacy ? "email" : "username"}
          type={legacy ? "email" : "text"}
          autoComplete="username"
          required
          maxLength={legacy ? 254 : 24}
        />
        <Field
          title="비밀번호"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          maxLength={128}
        />
        <button>로그인</button>
      </form>
      <div className="actions">
        <Link href="/member/join">회원가입</Link>
        <Link href={alternative}>{legacy ? "아이디로 로그인" : "기존 이메일 계정 로그인"}</Link>
        <a href="tel:15994897">계정 문의 1599-4897</a>
      </div>
    </Frame>
  );
}
