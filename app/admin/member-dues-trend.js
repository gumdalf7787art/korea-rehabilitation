import { Empty } from "../member/ui";

const formatNumber = new Intl.NumberFormat("ko-KR");
const formatChange = new Intl.NumberFormat("ko-KR", { signDisplay: "exceptZero" });
const count = (value) => formatNumber.format(value) + "명";
const difference = (value, previous) => previous == null ? "—" : formatChange.format(value - previous) + "명";
const series = [
  { key: "members", label: "회원 수", color: "#122947" },
  { key: "paid", label: "연회비 납부 회원 수", color: "#09758A" },
];

function TrendChart({ rows }) {
  const width = Math.max(560, rows.length * 82 + 72);
  const baseline = 199;
  const step = Math.max(1, Math.ceil(Math.max(...rows.map(({ members, paid }) => Math.max(members, paid))) / 4));
  const columnWidth = (width - 74) / rows.length;
  const y = (value) => baseline - value * 164 / (step * 4);
  return <>
    <ul className="memberTrendLegend">
      {series.map(({ key, color, label }) => <li key={key}><i style={{ background: color }} aria-hidden="true" />{label}</li>)}
    </ul>
    <div className="memberTrendScroll" tabIndex={0} role="region" aria-label="연도별 회원 변화 그래프">
      <svg viewBox={`0 0 ${width} 240`} style={{ minWidth: width }} role="img"
        aria-label="연도별 회원 수와 연회비 납부 회원 수를 비교하는 막대그래프">
        {[0, 1, 2, 3, 4].map((tick) => <g key={tick}>
          <line x1="63" x2={width - 11} y1={y(tick * step)} y2={y(tick * step)} stroke="var(--line)" />
          <text x="55" y={y(tick * step) + 4} textAnchor="end">{formatNumber.format(tick * step)}</text>
        </g>)}
        <text x="55" y="20" textAnchor="end">명</text>
        {rows.map((row, index) => {
          const center = 63 + columnWidth * (index + 0.5);
          return <g key={row.year}>
            {series.map(({ key, label, color }, position) => {
              const value = row[key];
              const x = center + (position === 0 ? -25 : 3);
              return <g key={key}>
                <title>{`${row.year}년 ${label} ${count(value)}`}</title>
                {value > 0 && <rect x={x} y={y(value)} width="22" height={baseline - y(value)} rx="2" fill={color} />}
                <text x={x + 11} y={y(value) - 7} textAnchor="middle" style={{ fill: color }}>{formatNumber.format(value)}</text>
              </g>;
            })}
            <text x={center} y="222" textAnchor="middle">{`${row.year}년`}</text>
          </g>;
        })}
      </svg>
    </div>
  </>;
}

export default function MemberDuesTrend({ rows, currentYear }) {
  const table = rows.map((row, index) => ({ ...row, previous: rows[index - 1] })).reverse();
  return <section className="box memberDuesTrend" aria-labelledby="member-dues-trend-title">
    <h2 id="member-dues-trend-title">회원 변화 추이</h2>
    <p className="muted">회원 수는 해당 연도 말 기준이며 올해는 현재 기준입니다. 연회비는 납부 대상 연도별로 집계하며 테스트 납부는 제외합니다.</p>
    {rows.length ? <>
      <TrendChart rows={rows} />
      <h3>연도별 집계</h3>
      <div className="memberTrendScroll" tabIndex={0} role="region" aria-label="연도별 회원 변화 집계표">
        <table className="memberTrendTable">
          <thead><tr><th scope="col">연도</th><th scope="col">회원 수</th><th scope="col">회원 수 증감</th>
            <th scope="col">연회비 납부 회원 수</th><th scope="col">납부 회원 수 증감</th></tr></thead>
          <tbody>{table.map(({ year, members, paid, previous }) => <tr key={year}>
            <th scope="row">{year}년{year === currentYear && <small>현재</small>}</th>
            <td>{count(members)}</td><td>{difference(members, previous?.members)}</td>
            <td>{count(paid)}</td><td>{difference(paid, previous?.paid)}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </> : <Empty>집계할 회원 또는 연회비 내역이 없습니다.</Empty>}
  </section>;
}
