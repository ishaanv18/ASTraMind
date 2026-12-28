import { useState } from 'react';
import { api } from '../../lib/api';
import { sourceOnDisk, useStore } from '../../lib/store';
import { useTask } from '../../lib/useTask';
import { Code, CodeArea, Field, LANGUAGES, Outcome, Prose, SourceNote, Tabs, ToolPage } from '../ui';

const SAMPLE = `def split_name(full_name):
    parts = full_name.strip().split()
    if not parts:
        raise ValueError("name is empty")
    return parts[0], " ".join(parts[1:])
`;

export default function Tests() {
  const { repo } = useStore();
  const ready = sourceOnDisk(repo);
  const [tab, setTab] = useState('snippet');
  const [f, setF] = useState({ code_snippet: '', language: 'python', target_file_path: '' });
  const make = useTask((body, signal) => api.testsGenerate(body, signal));
  const stale = useTask((signal) => api.testsStale({ repo_id: repo.id }, signal));
  return (
    <ToolPage slug="tests" repo={false}>
      <Tabs label="Mode" value={tab} onChange={setTab} options={[['snippet', 'From a snippet'], ['file', 'From a file'], ['stale', 'Find stale tests']]} />
      {tab !== 'snippet' && (repo ? <SourceNote>{tab === 'file' ? 'Paste the code as a snippet instead.' : 'There are no test files to check, so this is switched off.'}</SourceNote> : <p>Index a repository first, or start from a snippet.</p>)}
      {tab === 'snippet' && (
        <form onSubmit={(e) => { e.preventDefault(); make.run({ code_snippet: f.code_snippet, language: f.language }); }}>
          <CodeArea label="Code to test" required value={f.code_snippet} onChange={(v) => setF({ ...f, code_snippet: v })} sample={SAMPLE} />
          <div className="line-form"><Field label="Language"><select value={f.language} onChange={(e) => setF({ ...f, language: e.target.value })}>{LANGUAGES.map((l) => <option key={l}>{l}</option>)}</select></Field><button className="btn" disabled={make.loading}>Write tests</button></div>
        </form>
      )}
      {tab === 'file' && (
        <form className="line-form" onSubmit={(e) => { e.preventDefault(); make.run({ repo_id: repo.id, target_file_path: f.target_file_path.trim() }); }}>
          <Field label={`File in ${repo?.name || 'the repository'}`} className="grow"><input required value={f.target_file_path} onChange={(e) => setF({ ...f, target_file_path: e.target.value })} placeholder="src/utils/dates.py" /></Field>
          <button className="btn" disabled={!ready || make.loading}>Write tests</button>
        </form>
      )}
      {tab === 'stale' ? <>
        <button type="button" className="btn" disabled={!ready || stale.loading} onClick={() => stale.run()}>Check the tests</button>
        <Outcome task={stale} label="Comparing tests with the code">{(d) => d.total ? <ul className="findings">{d.stale_tests.map((t, i) => <li key={i}><div><p><strong>{t.test_function}</strong></p><p>{t.reason}</p><p className="soft">{t.test_file}{t.original_function ? `, tests ${t.original_function}` : ''}</p></div></li>)}</ul> : <p>No stale tests were found in the first ten test files.</p>}</Outcome>
      </> : (
        <Outcome task={make} label="Writing tests">{(d) => <><p className="soft">Run these before you trust them. Long files may be cut short.</p>{d.tests.includes('```') || /^Test generation failed/.test(d.tests) ? <Prose>{d.tests}</Prose> : <Code lang={d.language}>{d.tests}</Code>}</>}</Outcome>
      )}
    </ToolPage>
  );
}
