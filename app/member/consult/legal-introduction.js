import "./legal-introduction.css";

const guidance = [
  "최초 질의에 대한 응답 후, 추가 질의 1회까지 응답 가능합니다.",
  "본 상담은 참고용으로 활용하시기 바랍니다.",
  "법적인 자료로 활용을 요할 경우 본사무소 또는 타 법인을 통한 별도의 위임을 권고드립니다.",
  "상담을 위한 추가적인 사실관계와 자료 요청 시 협조해 주시기 바랍니다.",
];

const career = [
  ["2019.8. ~ 현재", "법률사무소 우리 대표 변호사"],
  ["2018.8. ~ 2019.7.", "법률사무소 우진 소속 변호사"],
  ["2023.11. ~ 현재", "통일부 2030 자문단"],
  ["2023.10. ~ 현재", "서울시 용산구청 정책자문위원회 위원"],
  ["2023.7. ~ 현재", "서울서부지방검찰청 옴부즈만"],
  ["2023.7. ~ 현재", "서울시 공익변호사"],
  ["2023.5. ~ 현재", "서울시 성북구청 무료법률상담 변호사"],
  ["2023.3. ~ 현재", "대한재활의학과의사회 법제이사"],
  ["2021.8. ~ 현재", "법무부 통일법무과 북한이탈주민 지원변호인"],
];

export default function LegalIntroduction() {
  return <section className="legalIntroduction" aria-labelledby="legalIntroductionTitle">
    <div className="legalIntroductionGuide">
      <h2 id="legalIntroductionTitle">변호사 법률 상담</h2>
      <ol>
        {guidance.map((item) => <li key={item}>{item}</li>)}
      </ol>
    </div>
    <figure className="legalIntroductionPortrait">
      <img src="/media/legal-advisor-woo-mi-yeon.webp" width="720" height="1179" alt="우미연 변호사" />
    </figure>
    <div className="legalIntroductionProfile">
      <h3>법제이사 우미연</h3>
      <ul>
        {career.map(([period, role]) => <li key={role}>
          <span>{period}</span><span>{role}</span>
        </li>)}
      </ul>
    </div>
  </section>;
}
