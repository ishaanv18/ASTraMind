import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import Logo from '../components/Logo';
import ThemeButton from '../components/ThemeButton';
import { GROUPS, TOOLS, toolBySlug } from '../data/tools';
import { useStore } from '../lib/store';
import { api } from '../lib/api';
import SignIn from './SignIn';
import { Growing, Problem } from './ui';
import '../styles/app.css';

function Health() {
  const [s, setS] = useState({ state: 'wait' });
  useEffect(() => {
    let live = true;
    const check = () => api.health().then(
      (h) => live && setS({ state: h.ai_available ? 'ok' : 'noai', h }),
      () => live && setS({ state: 'down' }),
    );
    check();
    const t = setInterval(check, 30000);
    return () => { live = false; clearInterval(t); };
  }, []);
  const text = {
    wait: 'Checking the backend', down: 'Backend not reachable',
    noai: 'No language model available', ok: `Ready, using ${s.h?.ai_env === 'production' ? 'Groq' : 'Ollama'}`,
  }[s.state];
  return <p className={`health h-${s.state}`}>{text}</p>;
}

export default function AppLayout() {
  const { restoreSession, sessionReady, sessionError, user, refreshRepos, repos, repo, selectRepo } = useStore();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const login = user?.login;

  useEffect(() => { restoreSession(); }, [restoreSession]);
  useEffect(() => { if (login) refreshRepos(); }, [login, refreshRepos]);
  useEffect(() => {
    const tool = toolBySlug(pathname.split('/')[2]);
    document.title = `${tool ? tool.name : 'Repositories'} · ASTraMind`;
    setOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="app">
      <a className="skip" href="#main">Skip to content</a>
      <aside className={open ? 'is-open' : ''}>
        <div className="aside-top">
          <Link to="/" aria-label="ASTraMind website"><Logo /></Link>
          <button type="button" className="menu-btn" aria-expanded={open} aria-controls="app-nav" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Tools'}</button>
        </div>
        <nav id="app-nav">
          <Link to="/app" className={`nav-root${pathname.split('/')[2] ? '' : ' active'}`} aria-current={pathname.split('/')[2] ? undefined : 'page'}>Repositories</Link>
          {GROUPS.map((g) => (
            <div key={g.id} className="nav-group">
              <h2>{g.name}</h2>
              <ul>{TOOLS.filter((t) => t.group === g.id).map((t) => <li key={t.slug}><NavLink to={`/app/${t.slug}`}>{t.name}</NavLink></li>)}</ul>
            </div>
          ))}
        </nav>
      </aside>
      <div className="app-main">
        <div className="app-bar">
          {repos?.length > 0 && (
            <label className="repo-pick"><span>Repository</span>
              <select value={repo?.id || ''} onChange={(e) => selectRepo(e.target.value)}>
                {repos.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </label>
          )}
          <Health />
          <ThemeButton />
        </div>
        <main id="main">
          {!sessionReady ? <Growing label="Checking your session" />
            : user ? <Suspense fallback={null}><Outlet key={pathname === '/app' ? 'home' : repo?.id} /></Suspense>
              : sessionError ? <Problem error={sessionError} retry={restoreSession} /> : <SignIn />}
        </main>
      </div>
    </div>
  );
}
