import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { api } from '../../lib/api';
import { sourceOnDisk, useStore } from '../../lib/store';
import { useTask } from '../../lib/useTask';
import { Empty, Field, Growing, Panel, Problem, Tabs, TreeProgress } from '../ui';

const JOB_KEY = 'astramind-job';
const nameFromUrl = (u) => u.trim().replace(/\/+$/, '').replace(/\.git$/, '').split('/').pop() || '';
const nameFromPath = (p) => p.trim().replace(/[\\/]+$/, '').split(/[\\/]/).pop() || '';
const count = (n, one) => `${Number(n || 0).toLocaleString()} ${one}${n === 1 ? '' : 's'}`;

function Job({ job, onEnd }) {
  const [s, setS] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    let live = true;
    let timer;
    let misses = 0;
    const poll = async () => {
      try {
        const next = await api.indexStatus(job.id);
        if (!live) return;
        misses = 0;
        setS(next);
        if (next.status === 'completed') { onEnd(job.id); return; }
        if (next.status === 'failed') { setError(new Error(next.error || next.message)); return; }
      } catch (e) {
        if (!live) return;
        // The server is often too busy embedding to answer every poll.
        if (e.status === 404 || ++misses > 8) { setError(e); return; }
      }
      timer = setTimeout(poll, 2000);
    };
    poll();
    return () => { live = false; clearTimeout(timer); };
  }, [job.id, onEnd]);

  if (error) return <div className="job"><Problem error={error} /><button type="button" className="text-btn" onClick={() => onEnd(null)}>Dismiss</button></div>;
  const pct = s?.percent || 0;
  return (
    <div className="job">
      <TreeProgress percent={pct} />
      <div>
        <h2>Indexing {job.name}</h2>
        <p className="job-pct" role="progressbar" aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100" aria-label={`Indexing ${job.name}`}>{Math.round(pct)}%</p>
        <p className="soft job-msg">{s?.message || 'Waiting to start'}</p>
        <p className="soft">You can leave this page. Indexing carries on.</p>
      </div>
    </div>
  );
}

function GitHubPanel({ onPick, busy }) {
  const [filter, setFilter] = useState('');
  const list = useTask(async (signal) => {
    // The backend has no route for listing GitHub repositories, so this asks GitHub directly.
    // The token stays in this function and is never stored in the browser.
    const { token } = await api.me();
    const res = await fetch('https://api.github.com/user/repos?per_page=100&sort=updated', { signal, headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' } });
    if (!res.ok) throw new Error(`GitHub refused to list your repositories (HTTP ${res.status}).`);
    return res.json();
  });
  const load = list.run;
  useEffect(() => { load(); }, [load]);

  const shown = (list.data || []).filter((r) => r.full_name.toLowerCase().includes(filter.toLowerCase()));
  return (
    <div>
      {list.loading && <Growing label="Loading from GitHub" />}
      {list.error && <Problem error={list.error} retry={() => load()} />}
      {list.data && <>
        <Field label="Filter"><input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} /></Field>
        <ul className="gh-list">
          {shown.map((r) => <li key={r.id}><div><strong>{r.full_name}</strong><span className="soft">{[r.language, r.private && 'private'].filter(Boolean).join(', ')}</span></div>
            <button type="button" className="btn btn-quiet btn-small" disabled={busy} onClick={() => onPick(r.clone_url, r.name)}>Index</button></li>)}
        </ul>
        {!shown.length && <p className="soft">Nothing matches.</p>}
        <p className="soft">Private repositories only work if the backend’s own Git has access to them.</p>
      </>}
    </div>
  );
}

function RepoCard({ r, active, onSelect, onDeleted }) {
  const [asking, setAsking] = useState(false);
  const remove = useTask(() => api.deleteRepo(r.id));
  const langs = Object.entries(r.language_summary || {}).sort((a, b) => b[1] - a[1]);
  const total = langs.reduce((s, [, n]) => s + n, 0) || 1;
  return (
    <motion.li layout className={`repo${active ? ' is-active' : ''}`} exit={{ opacity: 0 }}>
      <div className="repo-top"><h3>{r.name}</h3>{active && <span className="tag">Selected</span>}</div>
      <p>{count(r.total_files, 'file')}, {count(r.total_functions, 'function')}</p>
      {langs.length > 0 && <>
        <div className="lang-bar" aria-hidden="true">{langs.slice(0, 5).map(([l, n], i) => <span key={l} className={`l${i}`} style={{ flexGrow: n / total }} />)}</div>
        <p className="soft">{langs.slice(0, 3).map(([l, n]) => `${l} ${n}`).join(', ')}{langs.length > 3 ? ` and ${langs.length - 3} more` : ''}</p>
      </>}
      <p className="soft">{sourceOnDisk(r) ? 'Files on the server, so every tool works' : 'Files missing from the server, so some tools are off'}{r.indexed_at ? `. Indexed ${new Date(`${r.indexed_at}Z`).toLocaleDateString()}` : ''}</p>
      {remove.error && <Problem error={remove.error} />}
      {asking ? (
        <div className="actions"><p>Delete the index, chats, scans and server copy of {r.name}? This cannot be undone.</p>
          <button type="button" className="btn btn-danger btn-small" disabled={remove.loading} onClick={async () => { if (await remove.run()) onDeleted(r.id); }}>{remove.loading ? 'Deleting' : 'Delete'}</button>
          <button type="button" className="text-btn" onClick={() => setAsking(false)}>Keep it</button></div>
      ) : (
        <div className="actions"><button type="button" className="btn btn-small" onClick={onSelect}>Ask about it</button>
          <button type="button" className="text-btn" onClick={() => setAsking(true)}>Delete</button></div>
      )}
    </motion.li>
  );
}

export default function Overview() {
  const { user, repos, reposError, refreshRepos, repo, selectRepo } = useStore();
  const nav = useNavigate();
  const [from, setFrom] = useState('url');
  const [url, setUrl] = useState('');
  const [path, setPath] = useState('');
  const [name, setName] = useState('');
  const [job, setJob] = useState(() => { try { return JSON.parse(localStorage.getItem(JOB_KEY)); } catch { return null; } });
  const start = useTask((body) => api.indexRepo(body));

  const begin = async (body) => {
    const r = await start.run(body);
    if (!r) return;
    const next = { id: r.repo_id, name: body.repo_name };
    localStorage.setItem(JOB_KEY, JSON.stringify(next));
    setJob(next);
    setUrl(''); setPath(''); setName('');
  };
  const end = useCallback((id) => {
    localStorage.removeItem(JOB_KEY);
    setJob(null);
    if (id) { selectRepo(id); refreshRepos(); }
  }, [selectRepo, refreshRepos]);

  const auto = from === 'url' ? nameFromUrl(url) : nameFromPath(path);
  const submit = (e) => {
    e.preventDefault();
    begin({ repo_name: name.trim() || auto, ...(from === 'url' ? { github_url: url.trim() } : { repo_path: path.trim() }) });
  };

  return (
    <>
      <header className="tool-head"><h1>Repositories</h1><p>Index a repository once, then use every tool on it.</p></header>
      <div className="gh-user"><img src={user.avatar_url} alt="" width="36" height="36" /><p>Signed in as <strong>{user.login}</strong></p>
        <button type="button" className="text-btn" onClick={async () => { try { await api.logout(); } finally { window.dispatchEvent(new Event('astramind-signed-out')); } }}>Sign out</button></div>
      {job ? <Job key={job.id} job={job} onEnd={end} /> : (
        <Panel title="Index a repository">
          <Tabs label="Where is the code?" value={from} onChange={setFrom} options={[['url', 'GitHub address'], ['path', 'Folder'], ['github', 'My GitHub']]} />
          {start.loading ? <Growing label="Cloning the repository" slow="Large repositories take longer" /> : from === 'github' ? <GitHubPanel onPick={(github_url, repo_name) => begin({ github_url, repo_name })} busy={start.loading} /> : (
            <form onSubmit={submit}>
              {from === 'url'
                ? <Field label="Address" hint="Any public GitHub repository. The server keeps a copy until you delete it here."><input type="url" required pattern="https?://.+/.+/.+" placeholder="https://github.com/owner/repository" value={url} onChange={(e) => setUrl(e.target.value)} /></Field>
                : <Field label="Full path" hint="On the machine that runs the backend. Shared servers do not allow this."><input required placeholder="C:\projects\my-app" value={path} onChange={(e) => setPath(e.target.value)} /></Field>}
              <Field label="Name"><input value={name} placeholder={auto || 'Taken from the address'} onChange={(e) => setName(e.target.value)} /></Field>
              <button className="btn">Start indexing</button>
            </form>
          )}
          {start.error && <Problem error={start.error} />}
        </Panel>
      )}

      <section className="repos">
        <h2>Your repositories</h2>
        {reposError && <Problem error={reposError} retry={refreshRepos} />}
        {!repos && !reposError && <Growing label="Loading repositories" />}
        {repos?.length === 0 && <Empty title="Nothing here yet"><p>Index one above to get started.</p></Empty>}
        {repos?.length > 0 && <ul className="repo-list">{repos.map((r) => (
          <RepoCard key={r.id} r={r} active={repo?.id === r.id} onSelect={() => { selectRepo(r.id); nav('/app/ask'); }} onDeleted={(id) => { if (repo?.id === id) selectRepo(null); refreshRepos(); }} />
        ))}</ul>}
      </section>
    </>
  );
}
