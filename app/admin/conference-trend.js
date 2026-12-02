const milestones = [84, 70, 56, 42, 28, 14, 0];
const colors = ["#122947", "#08768e", "#a55b22", "#6b53a1"];
const patterns = [undefined, "7 4", "3 4", "10 4 2 4"];
const koreanDay = (value) => Math.floor((Date.parse(value) + 9 * 3600000) / 86400000);
const calendarDate = (value) => new Date(koreanDay(value) * 86400000).toISOString().slice(0, 10);
const dayLabel = (days) => days ? "D-" + days : "D-day";

function buildPoints(counts, firstVisibleDay) {
  const daily = new Map(counts.map(({ days, tally }) => [days, tally]));
  let total = counts.reduce((sum, { days, tally }) => sum + (days > 84 ? tally : 0), 0);
  const points = [];
  for (let days = 84; days >= firstVisibleDay; days--) {
    total += daily.get(days) || 0;
    points.push({ days, total });
  }
  return points;
}

export default function ConferenceTrend({ records, event, now }) {
  const firstVisibleDay = Math.max(0, koreanDay(event.starts_at) - koreanDay(now));
  const series = records.map((record, index) => ({
    ...record,
    points: buildPoints(record.counts, index === 0 ? firstVisibleDay : 0),
  }));
  const max = Math.max(0, ...series.map(({ points }) => points.at(-1)?.total || 0));
  const step = Math.max(1, Math.ceil(max / 4));
  const x = (days) => 46 + (84 - days) * 578 / 84;
  const y = (total) => 220 - total * 192 / (step * 4);
  const rows = milestones.map((days) => ({
    days,
    totals: series.map(({ points }) => points[84 - days]?.total),
  }));
  const current = series[0]?.points.at(-1);
  if (current && !milestones.includes(current.days)) {
    rows.push({ days: current.days, totals: series.map(({ points }) => points[84 - current.days]?.total) });
    rows.sort((a, b) => b.days - a.days);
  }
  return (
    <section className="box eventTrend" aria-labelledby="event-trend-title">
      <h3 id="event-trend-title">D-day 기준 누적 접수 추세</h3>
      <p className="muted">각 행사 시작일을 D-day로 맞춰 비교합니다. 접수는 등록 완료와 대기 신청을 합산하며 취소 건은 집계에서 제외합니다.</p>
      {series.length === 1 && <p className="muted">비교에 사용할 수 있는 과거 신청 기록이 아직 없습니다.</p>}
      {firstVisibleDay > 84 && <p className="muted">선택한 행사는 개최 12주 전부터 그래프에 표시됩니다.</p>}
      <div className="eventTrendScroll">
        <svg viewBox="0 0 654 273" role="img" aria-label="행사 12주 전부터 개최일까지 누적 접수 인원을 비교하는 그래프">
          {[0, 1, 2, 3, 4].map((index) => <g key={index}>
            <line x1="46" x2="624" y1={y(index * step)} y2={y(index * step)} stroke="var(--line)" />
            <text x="38" y={y(index * step) + 4} textAnchor="end">{index * step}</text>
          </g>)}
          <text x="38" y="15" textAnchor="end">명</text>
          {milestones.map((days) => <g key={days}>
            <line x1={x(days)} x2={x(days)} y1="28" y2="220" stroke="var(--line)" />
            <text x={x(days)} y="241" textAnchor="middle">{dayLabel(days)}</text>
            {days > 0 && <text x={x(days)} y="257" textAnchor="middle">{days / 7}주 전</text>}
          </g>)}
          {[...series].reverse().map(({ id, title, points }, reversedIndex) => {
            const index = series.length - 1 - reversedIndex;
            const last = points.at(-1);
            if (!last) return null;
            return <g key={id}>
              <polyline fill="none" stroke={colors[index]} strokeWidth={index === 0 ? 3 : 2}
                strokeDasharray={patterns[index]} strokeLinejoin="round"
                points={points.map(({ days, total }) => `${x(days)},${y(total)}`).join(" ")} />
              <circle cx={x(last.days)} cy={y(last.total)} r={index === 0 ? 4.5 : 3} fill={colors[index]}>
                <title>{`${title} · ${dayLabel(last.days)} · ${last.total}명`}</title>
              </circle>
            </g>;
          })}
        </svg>
      </div>
      <ul className="eventTrendLegend">
        {series.map(({ id, title, starts_at }, index) => <li key={id}>
          <i aria-hidden="true" style={{ borderColor: colors[index], borderTopStyle: index ? "dashed" : "solid" }} />
          {index === 0 ? "선택 행사" : calendarDate(starts_at)} · {title}
        </li>)}
      </ul>
      <details className="eventTrendNumbers">
        <summary>기준일별 인원 보기</summary>
        <div className="eventTrendScroll">
          <table>
            <thead><tr><th scope="col">기준일</th>{series.map(({ id, title, starts_at }) => (
              <th scope="col" key={id}>{calendarDate(starts_at)}<br />{title}</th>
            ))}</tr></thead>
            <tbody>{rows.map(({ days, totals }) => <tr key={days}>
              <th scope="row">{dayLabel(days)}</th>{totals.map((total, index) => <td key={series[index].id}>{total == null ? "—" : total + "명"}</td>)}
            </tr>)}</tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
