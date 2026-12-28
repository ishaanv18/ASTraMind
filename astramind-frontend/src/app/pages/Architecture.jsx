import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { sourceOnDisk, useStore } from '../../lib/store';
import { useTask } from '../../lib/useTask';
import { CodeArea, Field, Growing, Outcome, Panel, Problem, Prose, SourceNote, ToolPage } from '../ui';

function Body() {
  const { repo } = useStore();
  const [f, setF] = useState({ new_file_path: '', new_code: '' });
  const check = useTask((signal) => api.archCheck({ ...f, repo_id: repo.id }, signal));
  const stored = useTask(() => api.archPatterns(repo.id));
  const learn = useTask(() => api.archDetect(repo.id));
  const loadStored = stored.run;
  const load = useCallback(() => loadStored(), [loadStored]);
  useEffect(() => { load(); }, [load]);
  const patterns = learn.data?.patterns || stored.data?.patterns || [];
  const gone = !sourceOnDisk(repo);
  return (
    <>
      <SourceNote>{patterns.length ? 'The stored patterns below still work, but they cannot be learned again.' : 'No patterns can be learned, so checks will use general good practice.'}</SourceNote>
      <Panel title="Check new code">
        <form onSubmit={(e) => { e.preventDefault(); check.run().then((r) => { if (r) load(); }); }}>
          <Field label="Where will it live?"><input required value={f.new_file_path} onChange={(e) => setF({ ...f, new_file_path: e.target.value })} placeholder="routers/billing.py" /></Field>
          <CodeArea label="Code" required value={f.new_code} onChange={(v) => setF({ ...f, new_code: v })} />
          <button className="btn" disabled={check.loading}>Check it</button>
        </form>
        <Outcome task={check} label="Comparing with the codebase">{(d) => <><p className="soft">Compared with {d.patterns_used} learned patterns.</p><Prose>{d.review}</Prose></>}</Outcome>
      </Panel>
      <Panel title="Learned patterns" action={<button type="button" className="btn btn-quiet btn-small" disabled={gone || learn.loading} onClick={() => learn.run()}>{patterns.length ? 'Learn again' : 'Learn patterns'}</button>}>
        {(learn.loading || stored.loading) && <Growing label={learn.loading ? 'Reading sample files' : 'Loading patterns'} />}
        {(learn.error || stored.error) && <Problem error={learn.error || stored.error} />}
        {!learn.loading && !stored.loading && (patterns.length ? (
          <dl className="patterns">{patterns.map((p, i) => <div key={i}><dt>{String(p.pattern_type).replaceAll('_', ' ')}</dt><dd>{p.description}{p.example_file && <code>{p.example_file}</code>}</dd></div>)}</dl>
        ) : <p className="soft">None yet. {gone ? '' : 'They are learned on your first check, or when you ask.'}</p>)}
      </Panel>
    </>
  );
}
export default function Architecture() {
  return <ToolPage slug="architecture"><Body /></ToolPage>;
}
