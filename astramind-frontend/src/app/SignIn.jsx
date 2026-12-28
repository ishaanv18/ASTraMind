import { useState } from 'react';
import { api } from '../lib/api';
import { useStore } from '../lib/store';
import { useTask } from '../lib/useTask';
import { Field, Panel, Problem } from './ui';

export default function SignIn() {
  const { setUser } = useStore();
  const [pat, setPat] = useState('');
  const login = useTask((token) => api.login(token));
  const submit = async (e) => {
    e.preventDefault();
    const r = await login.run(pat.trim());
    if (r) setUser(r.user);
  };
  return (
    <>
      <header className="tool-head"><h1>Sign in</h1><p>Your repositories, chats and scans are only visible to you.</p></header>
      <Panel title="Use your GitHub account">
        <form onSubmit={submit}>
          <Field label="GitHub personal access token" hint="A token with no extra scopes is enough for public repositories. The backend checks it with GitHub and keeps it in a cookie for seven days.">
            <input type="password" required autoComplete="off" value={pat} onChange={(e) => setPat(e.target.value)} />
          </Field>
          {login.error && <Problem error={login.error} />}
          <div className="actions"><button className="btn" disabled={login.loading}>{login.loading ? 'Checking' : 'Sign in'}</button>
            <a className="link" href="https://github.com/settings/tokens" target="_blank" rel="noreferrer">Create a token</a></div>
        </form>
      </Panel>
    </>
  );
}
