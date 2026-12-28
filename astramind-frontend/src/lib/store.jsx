import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api';

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

const REPO_KEY = 'astramind-repo';

export function StoreProvider({ children }) {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || 'day');
  const [user, setUser] = useState(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [sessionError, setSessionError] = useState(null);
  const [repos, setRepos] = useState(null);
  const [reposError, setReposError] = useState(null);
  const [repoId, setRepoId] = useState(() => localStorage.getItem(REPO_KEY));

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggleTheme = useCallback(() => setTheme((t) => {
    const next = t === 'day' ? 'night' : 'day';
    localStorage.setItem('astramind-theme', next);
    return next;
  }), []);

  const restoreSession = useCallback(async () => {
    try {
      setUser((await api.me()).user);
      setSessionError(null);
    } catch (e) {
      setSessionError(e.status === 401 ? null : e);
    } finally {
      setSessionReady(true);
    }
  }, []);

  useEffect(() => {
    const signedOut = () => { setUser(null); setRepos(null); };
    window.addEventListener('astramind-signed-out', signedOut);
    return () => window.removeEventListener('astramind-signed-out', signedOut);
  }, []);

  const refreshRepos = useCallback(async () => {
    try {
      const { repositories } = await api.repos();
      setRepos(repositories);
      setReposError(null);
    } catch (e) {
      setReposError(e);
    }
  }, []);

  const selectRepo = useCallback((id) => {
    setRepoId(id);
    if (id) localStorage.setItem(REPO_KEY, id);
    else localStorage.removeItem(REPO_KEY);
  }, []);

  const repo = useMemo(() => {
    if (!repos?.length) return null;
    return repos.find((r) => r.id === repoId) || repos[0];
  }, [repos, repoId]);

  const value = {
    theme, toggleTheme, user, setUser, sessionReady, sessionError, restoreSession,
    repos, reposError, refreshRepos, repo, selectRepo,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// Clones can disappear, for example when a server without a persistent disk restarts.
export const sourceOnDisk = (repo) => !!repo?.files_available;
