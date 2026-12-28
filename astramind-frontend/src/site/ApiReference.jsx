import { useState } from 'react';
import { ENDPOINTS, ENDPOINT_COUNT } from '../data/endpoints';
import CopyButton from '../components/CopyButton';

const example = (t) => (!t || t === 'string' ? '…' : t === 'number' ? 1 : t.split(/ \| | to /)[0].replace('YYYY-MM-DD', '2026-01-31'));

function curl(e) {
  const base = `http://localhost:8000${e.path === '/health' ? '' : '/api/v1'}${e.path}`;
  const need = e.fields.filter((f) => f.required);
  if (e.method === 'GET') return `curl "${base}${need.length ? `?${need.map((f) => `${f.name}=${example(f.type)}`).join('&')}` : ''}"`;
  if (e.method === 'DELETE') return `curl -X DELETE "${base}"`;
  if (!e.fields.length) return `curl -X POST "${base}"`;
  const use = need.length ? need : e.fields.slice(0, 1);
  const body = Object.fromEntries(use.map((f) => {
    const v = example(f.type);
    return [f.name, /^\d+$/.test(v) ? Number(v) : v];
  }));
  return `curl -X POST "${base}" -H "Content-Type: application/json" -d '${JSON.stringify(body)}'`;
}

export default function ApiReference() {
  const [q, setQ] = useState('');
  const term = q.trim().toLowerCase();
  const groups = ENDPOINTS.map((g) => ({
    ...g, rows: g.rows.filter((r) => !term || `${g.name} ${r.method} ${r.path} ${r.summary}`.toLowerCase().includes(term)),
  })).filter((g) => g.rows.length);
  const shown = groups.reduce((n, g) => n + g.rows.length, 0);

  return (
    <div className="page">
      <header className="page-head">
        <h1>API reference</h1>
        <p>All {ENDPOINT_COUNT} endpoints. Paths start with <code>/api/v1</code>, bodies are JSON, and errors arrive as <code>{'{ "detail": "…" }'}</code>. Everything except <code>/health</code>, <code>/contact</code> and <code>/auth/session</code> needs the cookie you get by signing in, and you only see your own repositories. The running backend also serves an interactive version at <code>/docs</code>.</p>
        <label className="api-search"><span>Filter endpoints</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="security, POST, repo_id" /></label>
        <p className="api-count" role="status">{term ? `${shown} of ${ENDPOINT_COUNT} shown` : ''}</p>
      </header>
      {!shown && <p className="aside">Nothing matches “{q}”. Try a path such as search or a method such as DELETE.</p>}
      {groups.map((g) => (
        <section key={g.name} className="api-group">
          <h2>{g.name}</h2>
          <div>
            {g.rows.map((e) => (
              <details key={e.method + e.path}>
                <summary>
                  <span className={`method m-${e.method}`}>{e.method}</span>
                  <code>{e.path.split(/(\{[^}]+\})/).map((p, i) => (p.startsWith('{') ? <em key={i}>{p}</em> : p))}</code>
                  <span className="api-sum">{e.summary}{e.streams && <b className="streams">streams</b>}</span>
                </summary>
                <div className="api-body">
                  {e.fields.length > 0 && (
                    <div><h3>{e.method === 'GET' ? 'Query' : 'Body'}</h3>
                      <ul>{e.fields.map((f) => <li key={f.name}><code>{f.name}</code> <span>{f.type}{f.required ? ', required' : ''}</span></li>)}</ul></div>
                  )}
                  {e.returns && <div><h3>Returns</h3><p>{e.returns}</p></div>}
                  <div className="api-curl"><pre><code>{curl(e)}</code></pre><CopyButton text={curl(e)} /></div>
                </div>
              </details>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
