import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../../lib/api';
import { sourceOnDisk, useStore } from '../../lib/store';
import { useTask } from '../../lib/useTask';
import { Outcome, Prose, SourceNote, Tabs, ToolPage } from '../ui';

const METRICS = [
  ['cyclomatic_complexity', 'Complexity', 'Branches per file, on average'],
  ['avg_function_length', 'Function length', 'Lines per function, on average'],
  ['todo_count', 'TODO comments', 'TODO, FIXME, HACK and XXX'],
  ['undocumented_functions', 'Undocumented functions', 'Functions with no docstring'],
  ['duplicate_blocks', 'Duplicate blocks', 'Repeated blocks of 10 lines'],
];
const H = 120;
const fmt = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1));

function Line({ points, k, title, note, at, setAt }) {
  const box = useRef(null);
  const [w, setW] = useState(300);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  const vals = points.map((p) => p[k]);
  const max = Math.max(...vals, 1);
  const x = (i) => (points.length === 1 ? w / 2 : 6 + (i / (points.length - 1)) * (w - 12));
  const y = (v) => H - 6 - (v / max) * (H - 24);
  const i = at ?? points.length - 1;
  const pick = (e) => {
    const r = box.current.getBoundingClientRect();
    setAt(Math.max(0, Math.min(points.length - 1, Math.round(((e.clientX - r.left - 6) / (w - 12)) * (points.length - 1)))));
  };
  return (
    <figure className="chart">
      <figcaption><strong>{title}</strong><span className="soft">{note}</span></figcaption>
      <p className="chart-val">{fmt(vals[i])} <span>{points[i].date}, {points[i].commit_hash.slice(0, 7)}</span></p>
      <div ref={box} onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setAt(null)}>
        <svg width={w} height={H} role="img" aria-label={`${title}, from ${fmt(vals[0])} to ${fmt(vals.at(-1))}`}>
          <line x1="0" x2={w} y1={y(0)} y2={y(0)} className="axis" /><line x1="0" x2={w} y1={y(max)} y2={y(max)} className="axis" />
          <text x="0" y={y(max) - 5}>{fmt(max)}</text>
          <polyline points={vals.map((v, n) => `${x(n)},${y(v)}`).join(' ')} />
          <line x1={x(i)} x2={x(i)} y1={y(max)} y2={y(0)} className={`cross${at == null ? ' is-off' : ''}`} />
          <circle cx={x(i)} cy={y(vals[i])} r="5" />
        </svg>
      </div>
    </figure>
  );
}

function Charts({ series }) {
  const [at, setAt] = useState(null);
  return (
    <>
      <div className="charts">{METRICS.map(([k, t, n]) => <Line key={k} points={series} k={k} title={t} note={n} at={at} setAt={setAt} />)}</div>
      <details className="as-table"><summary>Show as a table</summary><div className="table-wrap"><table>
        <thead><tr><th>Date</th><th>Commit</th>{METRICS.map(([k, t]) => <th key={k}>{t}</th>)}</tr></thead>
        <tbody>{series.map((p) => <tr key={p.commit_hash}><td>{p.date}</td><td><code>{p.commit_hash.slice(0, 7)}</code></td>{METRICS.map(([k]) => <td key={k}>{fmt(p[k])}</td>)}</tr>)}</tbody>
      </table></div></details>
    </>
  );
}

function Body() {
  const { repo } = useStore();
  const [days, setDays] = useState('90');
  const history = useTask((d) => api.trendHistory(repo.id, d));
  const run = useTask((d, signal) => api.trends({ repo_id: repo.id, days_back: +d }, signal));
  const loadHistory = history.run;
  useEffect(() => { loadHistory(days); }, [loadHistory, days]);
  // Every run stores its commits again, so keep one point per commit.
  const series = useMemo(() => [...new Map((history.data?.time_series || []).map((p) => [p.commit_hash, p])).values()].sort((a, b) => a.date.localeCompare(b.date)), [history.data]);
  return (
    <>
      <SourceNote>New measurements need git history. Earlier ones are still shown.</SourceNote>
      <div className="bar-row">
        <Tabs label="Period" value={days} onChange={setDays} options={[['30', '30 days'], ['90', '90 days'], ['180', '180 days'], ['365', 'A year']]} />
        <button type="button" className="btn" disabled={run.loading || !sourceOnDisk(repo)} onClick={async () => { if (await run.run(days)) loadHistory(days); }}>Measure now</button>
      </div>
      <Outcome task={run} label="Measuring up to 20 commits">{(d) => <><Prose>{d.analysis}</Prose>{d.snapshot_only && <p className="soft">This folder has no git history, so only today’s files were measured.</p>}</>}</Outcome>
      {series.length > 0 ? <Charts key={days} series={series} /> : !run.loading && !history.loading && <p className="soft">No measurements stored for this period. Charts cover Python files only.</p>}
    </>
  );
}
export default function Trends() {
  return <ToolPage slug="trends"><Body /></ToolPage>;
}
