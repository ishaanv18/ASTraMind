import { useState } from 'react';
import { api } from '../../lib/api';
import { sourceOnDisk, useStore } from '../../lib/store';
import { useTask } from '../../lib/useTask';
import { Field, Outcome, Prose, SourceNote, Tabs, ToolPage } from '../ui';

const ROLES = [['new', 'New to the team'], ['frontend', 'Frontend'], ['backend', 'Backend'], ['fullstack', 'Full stack'], ['devops', 'DevOps']];

export default function Onboarding() {
  const { repo } = useStore();
  const [tab, setTab] = useState('tour');
  const [role, setRole] = useState('new');
  const [f, setF] = useState({ file_path: '', line_start: 1, line_end: 40 });
  const tour = useTask((signal) => api.tour({ repo_id: repo.id, role }, signal));
  const explain = useTask((signal) => api.explain({ repo_id: repo.id, file_path: f.file_path.trim(), line_start: +f.line_start, line_end: +f.line_end }, signal));
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const span = f.line_end - f.line_start;
  const bad = span < 0 ? 'The last line comes before the first.' : span > 200 ? 'Choose 200 lines or fewer.' : '';
  const gone = !sourceOnDisk(repo);
  return (
    <ToolPage slug="onboarding">
      <Tabs label="Mode" value={tab} onChange={setTab} options={[['tour', 'Take a tour'], ['explain', 'Explain some code']]} />
      <SourceNote>{tab === 'tour' ? 'A tour would be based on language counts alone, so treat the file names in it as guesses.' : 'There is nothing left to explain by line number.'}</SourceNote>
      {tab === 'tour' ? <>
        <fieldset className="choices"><legend>Your role</legend>{ROLES.map(([v, n]) => <label key={v}><input type="radio" name="role" checked={role === v} onChange={() => setRole(v)} /><span>{n}</span></label>)}</fieldset>
        <button type="button" className="btn" disabled={tour.loading} onClick={() => tour.run()}>Create the tour</button>
        <Outcome task={tour} label="Walking through the repository">{(d) => <Prose>{d.guide}</Prose>}</Outcome>
      </> : <>
        <form className="line-form" onSubmit={(e) => { e.preventDefault(); explain.run(); }}>
          <Field label="File" className="grow"><input required value={f.file_path} onChange={set('file_path')} placeholder="src/server/auth.py" /></Field>
          <Field label="From line"><input type="number" min="1" required value={f.line_start} onChange={set('line_start')} /></Field>
          <Field label="To line"><input type="number" min="1" required value={f.line_end} onChange={set('line_end')} /></Field>
          <button className="btn" disabled={gone || !!bad || explain.loading}>Explain</button>
        </form>
        {bad && <p className="soft" role="status">{bad}</p>}
        <Outcome task={explain} label="Reading the lines and their history">{(d) => <Prose>{d.explanation}</Prose>}</Outcome>
      </>}
    </ToolPage>
  );
}
