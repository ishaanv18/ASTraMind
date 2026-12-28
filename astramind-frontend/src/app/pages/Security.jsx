import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { sourceOnDisk, useStore } from '../../lib/store';
import { useTask } from '../../lib/useTask';
import { CodeArea, Field, LANGUAGES, Outcome, Panel, Prose, SourceNote, Tabs, ToolPage } from '../ui';

const LEVELS = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
const SAMPLE = `import os
from flask import request

DEBUG = True
api_key = "demo-not-a-real-key-123"

def run():
    name = request.args["name"]
    return eval(name)
`;

function Report({ d }) {
  const [level, setLevel] = useState(null);
  const n = (l) => d.findings.filter((f) => f.severity === l).length;
  const shown = d.findings.filter((f) => !level || f.severity === level);
  return (
    <>
      <div className="risk">
        <p className="big-num">{d.risk_score}<span>risk out of 100</span></p>
        <div className="levels">{LEVELS.map((l) => <button key={l} type="button" className={`sev sev-${l}`} aria-pressed={level === l} disabled={!n(l)} onClick={() => setLevel(level === l ? null : l)}><strong>{n(l)}</strong>{l.toLowerCase()}</button>)}</div>
      </div>
      {d.repo_id && <p className="soft">{d.files_scanned.toLocaleString()} {d.files_scanned === 1 ? 'file' : 'files'} read.</p>}
      <Prose>{d.ai_summary}</Prose>
      {!d.total_findings && <p className="soft">No rule matched. The rules look for known patterns line by line, so this is not proof that the code is safe.</p>}
      {d.total_findings > d.findings.length && <p className="soft">Showing the first {d.findings.length} of {d.total_findings}.</p>}
      <ul className="findings">{shown.map((f, i) => <li key={i}><span className={`sev-dot sev-${f.severity}`}>{f.severity.toLowerCase()}</span><div><p><strong>{f.description}</strong></p><p className="soft">{f.file_path} line {f.line_number}, <a href={`https://cwe.mitre.org/data/definitions/${f.cwe_id.replace('CWE-', '')}.html`} target="_blank" rel="noreferrer">{f.cwe_id}</a></p><code>{f.match}</code></div></li>)}</ul>
    </>
  );
}

function Past({ id, refresh }) {
  const past = useTask(() => api.securityHistory(id));
  const load = past.run;
  useEffect(() => { load(); }, [load, refresh]);
  if (!past.data?.scans.length) return null;
  return <Panel title="Earlier scans"><ul className="simple-rows">{past.data.scans.map((s) => <li key={s.id}><span>{new Date(`${s.scanned_at}Z`).toLocaleString()}</span><span>{s.findings.length} findings</span><strong>Risk {s.risk_score}</strong></li>)}</ul></Panel>;
}

export default function Security() {
  const { repo } = useStore();
  const ready = sourceOnDisk(repo);
  const [chosen, setTab] = useState(null);
  const tab = chosen || (ready ? 'repo' : 'code');
  const [code, setCode] = useState('');
  const [language, setLanguage] = useState('python');
  const scan = useTask((body, signal) => api.securityScan(body, signal));
  return (
    <ToolPage slug="security" repo={false}>
      <Tabs label="What to scan" value={tab} onChange={(t) => { setTab(t); scan.cancel(); }} options={[['repo', 'Whole repository'], ['code', 'A snippet']]} />
      {tab === 'repo' ? <>
        <SourceNote>There is nothing to scan, so scanning is switched off. You can still scan a snippet.</SourceNote>
        {!repo && <p>Index a repository first, or scan a snippet.</p>}
        <button type="button" className="btn" disabled={!ready || scan.loading} onClick={() => scan.run({ repo_id: repo.id })}>Scan {repo?.name || 'repository'}</button>
      </> : (
        <form onSubmit={(e) => { e.preventDefault(); scan.run({ code, language }); }}>
          <CodeArea label="Code" required value={code} onChange={setCode} sample={SAMPLE} />
          <div className="line-form"><Field label="Language"><select value={language} onChange={(e) => setLanguage(e.target.value)}>{LANGUAGES.map((l) => <option key={l}>{l}</option>)}</select></Field><button className="btn" disabled={scan.loading}>Scan snippet</button></div>
        </form>
      )}
      <Outcome task={scan} label="Checking every line">{(d) => <Report key={scan.data?.risk_score} d={d} />}</Outcome>
      {repo && tab === 'repo' && <Past id={repo.id} refresh={scan.data} />}
    </ToolPage>
  );
}
