import { useState } from 'react';
import { motion } from 'motion/react';
import { api } from '../../lib/api';
import { useStore } from '../../lib/store';
import { useTask } from '../../lib/useTask';
import { Code, Field, Outcome, ToolPage } from '../ui';

export function Hit({ file, fn, score, note, code, lang, i }) {
  const [open, setOpen] = useState(i < 2);
  return (
    <motion.li className="hit" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 10) * 0.04 }}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="hit-file"><strong>{file}</strong>{fn && <span>{fn}</span>}</span>
        <span className="hit-score"><i aria-hidden="true"><b style={{ width: `${Math.max(0, Math.min(1, score)) * 100}%` }} /></i>{score.toFixed(2)}</span>
      </button>
      {note && <p className="soft">{note}</p>}
      {open && <Code lang={lang}>{code}</Code>}
    </motion.li>
  );
}

export default function Search() {
  const { repo } = useStore();
  const [f, setF] = useState({ query: '', language: '', top_k: 10 });
  const task = useTask((signal) => api.search({ ...f, repo_id: repo.id }, signal));
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <ToolPage slug="search">
      <form className="line-form" onSubmit={(e) => { e.preventDefault(); task.run(); }}>
        <Field label="What does the code do?" className="grow"><input type="search" required value={f.query} onChange={set('query')} placeholder="checks whether a user is allowed in" /></Field>
        <Field label="Language"><select value={f.language} onChange={set('language')}><option value="">Any</option>{Object.keys(repo?.language_summary || {}).map((l) => <option key={l}>{l}</option>)}</select></Field>
        <Field label="Results"><select value={f.top_k} onChange={set('top_k')}>{[5, 10, 20, 50].map((n) => <option key={n}>{n}</option>)}</select></Field>
        <button className="btn" disabled={task.loading}>Search</button>
      </form>
      <Outcome task={task} label="Comparing meanings" slow="The first search loads the embedding model">
        {(d) => d.total ? <><p className="soft">{d.total} chunks, closest first. A score of 1 is an exact match in meaning.</p><ul className="hits">{d.results.map((r, i) => <Hit key={i} i={i} file={r.file_path} fn={r.function_name} score={r.score} code={r.content} lang={r.language} />)}</ul></>
          : <p>Nothing came back. Try other words{f.language ? ', or any language' : ''}.</p>}
      </Outcome>
    </ToolPage>
  );
}
