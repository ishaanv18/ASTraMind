import { useState } from 'react';
import { api } from '../../lib/api';
import { useStore } from '../../lib/store';
import { useTask } from '../../lib/useTask';
import { Field, Outcome, SourceNote, ToolPage } from '../ui';
import { Hit } from './Search';

const IDEAS = ['find all async functions without error handling', 'find functions longer than 50 lines', 'which files import from utils?', 'show everywhere we touch the database'];
const KIND = { semantic: 'Searched by meaning', structural: 'Walked the syntax trees', pattern: 'Scanned with a regular expression' };

export default function Query() {
  const { repo } = useStore();
  const [q, setQ] = useState('');
  const task = useTask((query, signal) => api.nlQuery({ query, repo_id: repo.id }, signal));
  return (
    <ToolPage slug="query">
      <SourceNote>Requests about meaning still work. Requests about structure or patterns will not run.</SourceNote>
      <form className="line-form" onSubmit={(e) => { e.preventDefault(); task.run(q); }}>
        <Field label="Find" className="grow"><input required value={q} onChange={(e) => setQ(e.target.value)} placeholder={IDEAS[0]} /></Field>
        <button className="btn" disabled={task.loading}>Find</button>
      </form>
      {!task.data && !task.loading && <div className="ideas">{IDEAS.map((i) => <button key={i} type="button" onClick={() => { setQ(i); task.run(i); }}>{i}</button>)}</div>}
      <Outcome task={task} label="Choosing a strategy and searching">
        {(d) => <><p><strong>{KIND[d.intent_type] || d.intent_type}</strong>, {d.total} {d.total === 1 ? 'match' : 'matches'}.</p>
          <ul className="hits">{d.results.map((r, i) => <Hit key={i} i={i} file={r.file_path} fn={r.function_name} score={r.relevance_score} note={r.match_reason} code={r.code_snippet} />)}</ul></>}
      </Outcome>
    </ToolPage>
  );
}
