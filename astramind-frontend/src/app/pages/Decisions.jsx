import { useState } from 'react';
import { api } from '../../lib/api';
import { useStore } from '../../lib/store';
import { useTask } from '../../lib/useTask';
import CopyButton from '../../components/CopyButton';
import { DownloadButton, Outcome, Prose, SourceNote, ToolPage } from '../ui';

function Records({ d }) {
  const [n, setN] = useState(0);
  if (!d.adrs.length) return <p>No large structural changes turned up in the last two years of history, so there is nothing to record.</p>;
  const a = d.adrs[n];
  return (
    <div className="split">
      <ul className="picker">{d.adrs.map((x, i) => <li key={x.filename}><button type="button" aria-pressed={i === n} onClick={() => setN(i)}><strong>{x.title}</strong><span>{x.inferred_date}, {Math.round(x.confidence_score * 100)}% confidence</span></button></li>)}</ul>
      <article><div className="panel-head"><code>{a.filename}</code><span className="row"><CopyButton text={a.content} /><DownloadButton name={a.filename} text={a.content} /></span></div><Prose>{a.content}</Prose></article>
    </div>
  );
}

export default function Decisions() {
  const { repo } = useStore();
  const task = useTask((signal) => api.adr({ repo_id: repo.id }, signal));
  return (
    <ToolPage slug="decisions">
      <SourceNote>Without git history the model can only guess at decisions from language counts.</SourceNote>
      <button type="button" className="btn" disabled={task.loading} onClick={() => task.run()}>Find decisions</button>
      <Outcome task={task} label="Reading two years of history">{(d) => <Records d={d} />}</Outcome>
    </ToolPage>
  );
}
