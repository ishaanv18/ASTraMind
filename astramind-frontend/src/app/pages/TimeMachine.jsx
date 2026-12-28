import { useState } from 'react';
import { api } from '../../lib/api';
import { sourceOnDisk, useStore } from '../../lib/store';
import { useTask } from '../../lib/useTask';
import { Field, Growing, Panel, Problem, Prose, SourceNote, ToolPage } from '../ui';

// Both answers travel base64 encoded in headers, cut at 500 characters by the backend.
const decode = (v) => {
  if (!v) return null;
  const text = new TextDecoder().decode(Uint8Array.from(atob(v), (c) => c.charCodeAt(0)));
  return text.length >= 499 ? `${text}…` : text;
};
const today = new Date().toISOString().slice(0, 10);
const monthsAgo = (n) => { const d = new Date(); d.setMonth(d.getMonth() - n); return d.toISOString().slice(0, 10); };

export default function TimeMachine() {
  const { repo } = useStore();
  const [f, setF] = useState({ question: '', as_of_date: monthsAgo(3) });
  const [text, setText] = useState('');
  const task = useTask(async (signal) => {
    setText('');
    const h = await api.timeMachine({ ...f, repo_id: repo.id }, (d) => { if (d.content) setText((t) => t + d.content); }, signal);
    return { then: decode(h.get('X-Historical-Answer')), now: decode(h.get('X-Current-Answer')), date: f.as_of_date };
  });
  return (
    <ToolPage slug="time-machine">
      <SourceNote>The time machine needs git history, so it cannot run on this repository.</SourceNote>
      <form className="line-form" onSubmit={(e) => { e.preventDefault(); task.run(); }}>
        <Field label="Question" className="grow"><input required value={f.question} onChange={(e) => setF({ ...f, question: e.target.value })} placeholder="How are errors reported to the user?" /></Field>
        <Field label="Compare today with"><input type="date" required max={today} value={f.as_of_date} onChange={(e) => setF({ ...f, as_of_date: e.target.value })} /></Field>
        <button className="btn" disabled={task.loading || !sourceOnDisk(repo)}>Travel</button>
      </form>
      <div className="ideas">{[1, 3, 6, 12].map((m) => <button key={m} type="button" onClick={() => setF({ ...f, as_of_date: monthsAgo(m) })}>{m === 12 ? 'A year ago' : m === 1 ? 'A month ago' : `${m} months ago`}</button>)}</div>
      {task.loading && !text && <Growing label={`Indexing the repository as it was on ${f.as_of_date}`} slow="The first visit to a date is the slow one" onCancel={task.cancel} />}
      {task.error && <Problem error={task.error} />}
      {text && <Panel title="What changed"><Prose>{text}</Prose></Panel>}
      {task.data?.then && <div className="pair-cols"><Panel title={`On ${task.data.date}`}><Prose>{task.data.then}</Prose></Panel><Panel title="Today"><Prose>{task.data.now}</Prose></Panel></div>}
    </ToolPage>
  );
}
