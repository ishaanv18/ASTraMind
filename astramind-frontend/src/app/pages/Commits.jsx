import { useState } from 'react';
import { api } from '../../lib/api';
import { sourceOnDisk, useStore } from '../../lib/store';
import { useTask } from '../../lib/useTask';
import CopyButton from '../../components/CopyButton';
import { DIFF_SAMPLE } from '../samples';
import { CodeArea, Field, Outcome, SourceNote, Tabs, ToolPage } from '../ui';

const has = (v) => v && v.toLowerCase() !== 'none';
const full = (d) => [d.subject, d.body, has(d.breaking_changes) && `BREAKING CHANGE: ${d.breaking_changes}`, has(d.issue_keywords) && d.issue_keywords].filter(Boolean).join('\n\n');

export default function Commits() {
  const { repo } = useStore();
  const ready = sourceOnDisk(repo);
  const [tab, setTab] = useState('message');
  const [diff, setDiff] = useState('');
  const [limit, setLimit] = useState(50);
  const msg = useTask((signal) => api.commitMessage({ repo_id: repo.id, diff_text: diff || undefined }, signal));
  const hist = useTask((signal) => api.commitHistory({ repo_id: repo.id, limit: +limit }, signal));
  return (
    <ToolPage slug="commits">
      <Tabs label="Mode" value={tab} onChange={setTab} options={[['message', 'Write a message'], ['history', 'Grade the history']]} />
      {tab === 'message' ? <>
        <form onSubmit={(e) => { e.preventDefault(); msg.run(); }}>
          <CodeArea label="Diff" required={!ready} value={diff} onChange={setDiff} sample={DIFF_SAMPLE} hint={ready ? `Leave it empty to use the uncommitted changes in ${repo?.name}.` : 'The output of git diff --staged.'} />
          <button className="btn" disabled={msg.loading}>Write the message</button>
        </form>
        <Outcome task={msg} label="Summing up the change">{(d) => <div className="commit-card"><pre>{full(d)}</pre><CopyButton text={full(d)} label="Copy message" /></div>}</Outcome>
      </> : <>
        <SourceNote>Commit messages are part of the git history, so they cannot be graded.</SourceNote>
        <form className="line-form" onSubmit={(e) => { e.preventDefault(); hist.run(); }}>
          <Field label="Commits to read"><input type="number" min="1" max="500" required value={limit} onChange={(e) => setLimit(e.target.value)} /></Field>
          <button className="btn" disabled={!ready || hist.loading}>Grade them</button>
        </form>
        <Outcome task={hist} label="Reading commit messages">
          {(d) => d.commits_analyzed ? <><p className="big-num">{d.quality_score}<span>out of 100, from {d.commits_analyzed} commits</span></p>
            <div className="pair-cols"><section><h2>Problems</h2><ul className="bullets">{d.issues.map((x, i) => <li key={i}>{x}</li>)}</ul></section><section><h2>What to do</h2><ul className="bullets">{d.recommendations.map((x, i) => <li key={i}>{x}</li>)}</ul></section></div></>
            : <p>{d.issues[0] || 'No commits could be read.'}</p>}
        </Outcome>
      </>}
    </ToolPage>
  );
}
