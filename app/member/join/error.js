"use client";

import { Frame } from "../ui";

export default function JoinError() {
  return (
    <Frame
      title="회원가입 화면을 불러오지 못했습니다"
      description="회원가입 페이지를 새로 열어 주세요. 이미 가입을 제출하셨다면 로그인 화면에서 가입한 아이디로 로그인해 보세요."
      narrow
    >
      <div className="actions">
        <a href="/member/join" className="action">회원가입 다시 열기</a>
        <a href="/member/login" className="action secondary">로그인</a>
      </div>
    </Frame>
  );
}
