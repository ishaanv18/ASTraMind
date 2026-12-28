import { useState } from 'react';
import { api } from '../../lib/api';
import { useTask } from '../../lib/useTask';
import { CodeArea, Field, Outcome, Prose, ToolPage } from '../ui';

const TYPES = [['requirements', 'requirements.txt'], ['package_json', 'package.json'], ['pyproject', 'pyproject.toml'], ['pom', 'pom.xml']];
const SAMPLE = 'fastapi==0.115.6\nrequests==2.32.3\npydantic==2.10.3\nuvicorn==0.32.1';
const guess = (t) => {
  const s = t.trim();
  if (s.startsWith('{')) return 'package_json';
  if (s.startsWith('<')) return 'pom';
  if (/^\[(project|tool|build-system)/m.test(s)) return 'pyproject';
  return 'requirements';
};
const state = (d) => {
  if (d.cves.length) return ['bad', `${d.cves.length} ${d.cves.length === 1 ? 'advisory' : 'advisories'}`];
  if (!d.cves_checked) return ['unknown', 'Advisories not checked'];
  if (!d.latest_version) return ['unknown', 'Not found in registry'];
  if (d.current_version && d.current_version !== d.latest_version) return ['old', 'Update available'];
  if (d.days_since_release > 365) return ['old', 'No release in a year'];
  return ['ok', d.current_version ? 'Up to date' : 'Not pinned'];
};

export default function Dependencies() {
  const [text, setText] = useState('');
  const [type, setType] = useState('requirements');
  const change = (t) => { setText(t); setType(guess(t)); };
  const task = useTask((signal) => api.deps({ file_content: text, file_type: type }, signal));
  return (
    <ToolPage slug="dependencies" repo={false}>
      <form onSubmit={(e) => { e.preventDefault(); task.run(); }}>
        <CodeArea label="Paste a dependency file" required value={text} onChange={change} rows={10} sample={SAMPLE} hint="The first 30 packages are checked. A package without a version is checked as its latest release." />
        <div className="line-form">
          <Field label="Kind of file"><select value={type} onChange={(e) => setType(e.target.value)}>{TYPES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></Field>
          <label className="btn btn-quiet file-btn">Choose a file<input type="file" accept=".txt,.json,.toml,.xml" onChange={async (e) => { const file = e.target.files[0]; if (file) change(await file.text()); e.target.value = ''; }} /></label>
          <button className="btn" disabled={task.loading}>Check packages</button>
        </div>
      </form>
      <Outcome task={task} label="Asking the registries and OSV.dev">
        {(d) => <>
          <p><strong>{d.total} packages, {d.cve_count} known {d.cve_count === 1 ? 'advisory' : 'advisories'}.</strong></p>
          {d.unchecked_count > 0 && <p className="note">OSV.dev did not answer for {d.unchecked_count} {d.unchecked_count === 1 ? 'package' : 'packages'}, so {d.unchecked_count === 1 ? 'its' : 'their'} advisories are unknown. Try again in a moment.</p>}
          <div className="table-wrap"><table>
            <thead><tr><th>Package</th><th>Yours</th><th>Latest</th><th>Licence</th><th>Last release</th><th>State</th></tr></thead>
            <tbody>{[...d.dependencies].sort((a, b) => b.cves.length - a.cves.length).map((p) => { const [k, t] = state(p); return (
              <tr key={p.name}><td><strong>{p.name}</strong></td><td>{p.current_version || 'Any'}</td><td>{p.latest_version || 'Unknown'}</td><td className="clip">{(p.license || 'Unknown').slice(0, 40)}</td><td>{p.last_release_date || 'Unknown'}</td>
                <td><span className={`state s-${k}`}>{t}</span>{p.cves.map((c) => <a key={c.id} className="cve" href={`https://osv.dev/vulnerability/${encodeURIComponent(c.id)}`} target="_blank" rel="noreferrer" title={c.summary}>{c.cve_ids?.[0] || c.id}{c.severity !== 'UNKNOWN' && `, ${c.severity.toLowerCase()}`}</a>)}</td></tr>); })}</tbody>
          </table></div>
          <Prose>{d.analysis}</Prose>
        </>}
      </Outcome>
    </ToolPage>
  );
}
