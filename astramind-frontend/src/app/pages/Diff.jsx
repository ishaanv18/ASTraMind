import { useState } from 'react';
import { api } from '../../lib/api';
import { sourceOnDisk, useStore } from '../../lib/store';
import { useTask } from '../../lib/useTask';
import CopyButton from '../../components/CopyButton';
import { DIFF_SAMPLE } from '../samples';
import { CodeArea, Field, Outcome, Prose, Tabs, ToolPage } from '../ui';

export default function Diff() {
  const { repo } = useStore();
  const canBranch = sourceOnDisk(repo);
  const [tab, setTab] = useState('paste');
  const [diff, setDiff] = useState('');
  const [b, setB] = useState({ base_branch: 'main', compare_branch: '' });
  const task = useTask(async (kind, signal) => {
    if (kind === 'pr') {
      const r = await api.prDescription({ diff_text: diff }, signal);
      return { text: r.pr_description, stats: { files_changed: r.stats.total_files, lines_added: r.stats.lines_added, lines_removed: r.stats.lines_removed }, pr: true };
    }
    const r = await api.diffAnalyze(kind === 'branch' ? { repo_id: repo.id, ...b } : { diff_text: diff }, signal);
    return { text: r.analysis, stats: r.stats };
  });
  return (
    <ToolPage slug="diff" repo={false}>
      {canBranch && <Tabs label="Source" value={tab} onChange={setTab} options={[['paste', 'Paste a diff'], ['branch', 'Compare branches']]} />}
      {tab === 'branch' && canBranch ? (
        <form className="line-form" onSubmit={(e) => { e.preventDefault(); task.run('branch'); }}>
          <Field label="Base branch"><input required value={b.base_branch} onChange={(e) => setB({ ...b, base_branch: e.target.value })} /></Field>
          <Field label="Branch to compare"><input required value={b.compare_branch} onChange={(e) => setB({ ...b, compare_branch: e.target.value })} placeholder="feature/auth" /></Field>
          <button className="btn" disabled={task.loading}>Analyse</button>
        </form>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); task.run('diff'); }}>
          <CodeArea label="Diff" required value={diff} onChange={setDiff} rows={14} sample={DIFF_SAMPLE} hint="The output of git diff. Only the first 12,000 characters are read." />
          <div className="actions"><button className="btn" disabled={task.loading}>Analyse</button><button type="button" className="btn btn-quiet" disabled={task.loading || !diff.trim()} onClick={() => task.run('pr')}>Write a pull request description</button></div>
        </form>
      )}
      <Outcome task={task} label="Reading the change">
        {(d) => <>
          <div className="diff-stats"><span>{d.stats.files_changed} {d.stats.files_changed === 1 ? 'file' : 'files'}</span><span className="plus">+{d.stats.lines_added}</span><span className="minus">−{d.stats.lines_removed}</span>{d.pr && <CopyButton text={d.text} label="Copy description" />}</div>
          {d.stats.functions_modified?.length > 0 && <p className="soft">Functions touched: {d.stats.functions_modified.join(', ')}</p>}
          <Prose>{d.text}</Prose>
        </>}
      </Outcome>
    </ToolPage>
  );
}
