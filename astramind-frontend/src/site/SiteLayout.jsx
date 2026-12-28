import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import Logo from '../components/Logo';
import ThemeButton from '../components/ThemeButton';
import { REPO_URL } from '../data/system';
import '../styles/site.css';

const LINKS = [['/how-it-works', 'How it works'], ['/tools', 'Tools'], ['/api', 'API'], ['/setup', 'Setup'], ['/about', 'About']];
const TITLES = { '/': 'ASTraMind: ask your codebase', ...Object.fromEntries(LINKS.map(([p, n]) => [p, `${n} · ASTraMind`])) };

export default function SiteLayout() {
  const [open, setOpen] = useState(false);
  const { pathname, hash } = useLocation();
  useEffect(() => {
    document.title = TITLES[pathname] || 'Page not found · ASTraMind';
    setOpen(false);
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);

  return (
    <div className="site">
      <a className="skip" href="#main">Skip to content</a>
      <header className="site-head">
        <Link to="/" aria-label="ASTraMind home"><Logo /></Link>
        <nav className={open ? 'is-open' : ''} id="site-nav">
          {LINKS.map(([to, name]) => <NavLink key={to} to={to}>{name}</NavLink>)}
          <Link className="nav-app" to="/app">Open the app</Link>
        </nav>
        <div className="head-end">
          <ThemeButton />
          <Link className="btn btn-small" to="/app">Open the app</Link>
          <button type="button" className="menu-btn" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}</button>
        </div>
      </header>
      <main id="main"><Outlet /></main>
      <footer className="site-foot">
        <p className="foot-word" aria-hidden="true">{[...'ASTraMind'].map((c, i) => <span key={i}>{c}</span>)}</p>
        <div className="foot-row">
          <nav>{LINKS.map(([to, name]) => <Link key={to} to={to}>{name}</Link>)}<a href={REPO_URL}>Source on GitHub</a></nav>
          <p>Abstract Syntax Tree, plus a mind to read it.</p>
        </div>
      </footer>
    </div>
  );
}
