import { useState } from 'react';
import { api } from '../../lib/api';
import { useStore } from '../../lib/store';
import { useTask } from '../../lib/useTask';
import { Field, Growing, Problem, Prose, ToolPage } from '../ui';

const IDEAS = ['How does a request travel through this project?', 'Where is input validated?', 'What happens when something fails?'];

export default function Ask() {
  const { repo } = useStore();
  const [q, setQ] = useState('');
  const [log, setLog] = useState([]);
  const task = useTask((question, signal) => api.ask({ question, repo_id: repo.id }, signal));
  const ask = async (question) => {
    const r = await task.run(question);
    if (r) { setLog((l) => [{ id: Date.now(), question, answer: r.answer }, ...l]); setQ(''); }
  };
  return (
    <ToolPage slug="ask">
      <form className="line-form" onSubmit={(e) => { e.preventDefault(); ask(q.trim()); }}>
        <Field label={`Your question about ${repo?.name}`} className="grow"><input required value={q} onChange={(e) => setQ(e.target.value)} /></Field>
        <button className="btn" disabled={task.loading}>Ask</button>
      </form>
      {!log.length && !task.loading && <div className="ideas">{IDEAS.map((i) => <button key={i} type="button" onClick={() => { setQ(i); ask(i); }}>{i}</button>)}</div>}
      {task.loading && <Growing label="Reading the closest code" slow="A local model can take a few minutes" onCancel={task.cancel} />}
      {task.error && <Problem error={task.error} />}
      {log.map((x) => <article key={x.id} className="qa"><h2>{x.question}</h2><Prose>{x.answer}</Prose></article>)}
      {log.length > 0 && <p className="soft">Each question stands alone. For a conversation, use the pair programmer.</p>}
    </ToolPage>
  );
}
