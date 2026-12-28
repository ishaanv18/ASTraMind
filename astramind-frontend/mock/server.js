// A stand-in for the FastAPI backend, for working on the interface without Python or a model.
// It returns the same shapes as astramind-backend/routers. Every AI text says it is sample data.
// Run with: npm run mock
import http from 'node:http';
import { randomUUID } from 'node:crypto';

const PORT = Number(process.env.PORT || 8000);
const WAIT = Number(process.env.MOCK_DELAY || 700);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = () => new Date().toISOString().replace('Z', '');
const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const NOTE = '_Sample text from the mock server. No model wrote this._\n\n';

// Always signed in as this user, until the browser signs out.
const USER = { login: 'sample-user', name: 'Sample User', avatar_url: '/favicon.svg', email: null };
const LOCAL = '11111111-1111-4111-8111-111111111111';
const CLONE = '22222222-2222-4222-8222-222222222222';
const repos = new Map([
  [LOCAL, { id: LOCAL, name: 'sample-shop', repo_path: 'C:/projects/sample-shop', github_user: USER.login, files_available: true, language_summary: { python: 42, javascript: 18, yaml: 6, markdown: 4 }, total_files: 70, total_functions: 318, indexed_at: now(), created_at: now() }],
  [CLONE, { id: CLONE, name: 'sample-clone', repo_path: `./repos/${CLONE}`, github_user: USER.login, files_available: false, language_summary: { typescript: 55, css: 9 }, total_files: 64, total_functions: 201, indexed_at: now(), created_at: now() }],
]);
const jobs = new Map();
const chats = new Map();
const scans = new Map();
const metrics = new Map();

const CHUNK = 'async def charge(order, gateway):\n    if order.total <= 0:\n        raise ValueError("nothing to charge")\n    receipt = await gateway.charge(order.total, order.currency)\n    return receipt.id';
const hits = [['payments/charge.py', 'charge', 0.8123], ['orders/checkout.py', 'checkout', 0.6641], ['tests/test_charge.py', 'test_rejects_zero', 0.4387]];

class Fail extends Error { constructor(status, detail) { super(String(detail)); this.status = status; this.detail = detail; } }
const need = (id) => { const r = repos.get(id); if (!r) throw new Fail(404, `Repository ${id} not found.`); return r; };
const source = (id) => { const r = need(id); if (!r.files_available) throw new Fail(409, 'The files of this repository are not on the server, so there is nothing to check. Index it again to use this tool.'); return r; };
const must = (body, ...keys) => {
  const missing = keys.filter((k) => body[k] === undefined);
  if (missing.length) throw new Fail(422, missing.map((k) => ({ loc: ['body', k], msg: 'Field required', type: 'missing' })));
};
const stats = (diff) => {
  const lines = diff.split('\n');
  return { files: lines.filter((l) => l.startsWith('diff --git')).map((l) => l.split(' b/').pop()), added: lines.filter((l) => /^\+(?!\+\+)/.test(l)).length, removed: lines.filter((l) => /^-(?!--)/.test(l)).length };
};
const scan = (code, file) => code.split('\n').flatMap((line, i) => [
  [/(password|secret|api_key|token)\s*=\s*["'][\w+/=-]{8,}["']/i, 'CWE-798', 'HIGH', 'Hardcoded credential: sensitive value assigned as a string literal'],
  [/\beval\s*\(/, 'CWE-95', 'HIGH', 'Dangerous eval() call: can execute arbitrary code'],
  [/DEBUG\s*=\s*True/, 'CWE-489', 'MEDIUM', 'Debug mode enabled in production configuration'],
].filter(([re]) => re.test(line)).map(([, cwe_id, severity, description]) => ({ file_path: file, line_number: i + 1, severity, cwe_id, description, match: line.trim() })));

function startJob(id, name, repo) {
  const total = 48;
  const began = Date.now();
  jobs.set(id, () => {
    const p = Math.min(100, Math.round((Date.now() - began) / 80));
    if (p >= 100 && !repos.has(id)) repos.set(id, { ...repo, id, name, language_summary: { python: 40, json: 8 }, total_files: total, total_functions: 173, indexed_at: now(), created_at: now() });
    const files_done = Math.min(total, Math.round((p / 50) * total));
    return { repo_id: id, status: p >= 100 ? 'completed' : 'running', percent: p, files_done, total_files: total, error: null,
      message: p >= 100 ? 'Done! 48 files, 173 functions, 212 vectors indexed.' : p < 50 ? `Parsing ${files_done}/${total}: src/module_${files_done}.py` : p < 90 ? `Processed ${Math.round((p - 50) * 5.3)}/212 vectors...` : 'Saving metadata for 48 files...' };
  });
}
const chatTurn = (b, reply) => {
  const id = b.conversation_id || randomUUID();
  const c = chats.get(id) || { id, repo_id: b.repo_id, title: b.message.slice(0, 60), messages: [], created_at: now() };
  c.messages.push({ role: 'user', content: b.message, timestamp: now() }, { role: 'assistant', content: reply, timestamp: now() });
  c.updated_at = now();
  chats.set(id, c);
  return id;
};
const events = (text, extra = {}, headers = {}) => ({ sse: text.match(/[\s\S]{1,14}/g).map((content) => ({ content, ...extra })), headers });
const CODE = '```python\nasync def charge(order, gateway):\n    receipt = await gateway.charge(order.total)\n    return receipt.id\n```';

const conversations = (id) => {
  need(id);
  const list = [...chats.values()].filter((c) => c.repo_id === id).map((c) => ({ id: c.id, repo_id: id, title: c.title, message_count: c.messages.length, created_at: c.created_at, updated_at: c.updated_at }));
  return { repo_id: id, conversations: list.reverse(), total: list.length };
};
const getChat = (id) => { const c = chats.get(id); if (!c) throw new Fail(404, `Conversation ${id} not found.`); return c; };
const dropChat = (id) => { getChat(id); chats.delete(id); return { conv_id: id, deleted: true }; };

const routes = {
  'GET /index/repositories': () => ({ repositories: [...repos.values()], total: repos.size }),
  'GET /index/repository/:id': ({ id }) => need(id),
  'GET /index/status/:id': ({ id }) => { if (!jobs.has(id)) throw new Fail(404, `No indexing job found for repo_id=${id}.`); return jobs.get(id)(); },
  'POST /index/repository': (_, b) => {
    must(b, 'repo_name');
    if (!b.repo_path && !b.github_url) throw new Fail(422, 'Either repo_path or github_url must be provided.');
    const id = randomUUID();
    startJob(id, b.repo_name, { repo_path: b.repo_path || `./repos/${id}`, github_user: USER.login, files_available: true });
    return { repo_id: id, message: 'Indexing started. Poll status_url for progress.', status_url: `/api/v1/index/status/${id}` };
  },
  'DELETE /index/repository/:id': ({ id }) => { repos.delete(id); return { repo_id: id, deleted: true, warnings: [] }; },
  'GET /search': (_, __, q) => { need(q.get('repo_id')); return { query: q.get('query'), repo_id: q.get('repo_id'), total: hits.length, results: hits.map(([file_path, function_name, score]) => ({ file_path, function_name, score, content: CHUNK, language: 'python' })) }; },
  'POST /ask': (_, b) => { must(b, 'question', 'repo_id'); need(b.repo_id); return { answer: `${NOTE}Charging happens in \`payments/charge.py\`. The \`charge\` function rejects totals of zero or less, then calls the gateway.\n\n${CODE}` }; },
  'POST /nl/query': (_, b) => {
    must(b, 'repo_id', 'query');
    const r = need(b.repo_id);
    const intent_type = /async|longer|import/.test(b.query) ? 'structural' : 'semantic';
    if (intent_type === 'structural') source(r.id);
    const results = hits.map(([file_path, function_name, s]) => ({ file_path, function_name, code_snippet: CHUNK, match_reason: intent_type === 'structural' ? 'async function' : `semantic similarity (score: ${s})`, relevance_score: s }));
    return { repo_id: r.id, query: b.query, intent_type, results, total: results.length };
  },
  'POST /debug/analyze': (_, b) => { must(b, 'error_message'); return { repo_id: b.repo_id, error_message: b.error_message, agent_1_logic: `${NOTE}The lookup can return nothing and the result is used without a check.`, agent_2_runtime: `${NOTE}\`order["items"][0]\` is \`None\` when a line item was deleted.`, agent_3_config: `${NOTE}Nothing in the environment points to this error.`, synthesis_stream_url: '/api/v1/debug/stream-synthesis', chunks_used: 3 }; },
  'POST /debug/synthesize': (_, b) => { must(b, 'error_message'); return { synthesis: `${NOTE}**Root cause:** deleted items stay in the order as empty entries.\n\n\`\`\`diff\n- total = order["items"][0]["price"]\n+ item = next((i for i in order["items"] if i), None)\n\`\`\`` }; },
  'POST /diff/analyze': (_, b) => { if (!b.diff_text && !b.compare_branch) throw new Fail(422, 'Provide either diff_text OR (repo_id + base_branch + compare_branch).'); const s = stats(b.diff_text || ''); return { analysis: `${NOTE}## Summary\nThe lookup is now asynchronous and raises a 404 for missing users.\n\n## Risks\nRating: MEDIUM. Callers must now await it.\n\n## Missing Tests\n- A deleted user with \`include_deleted\``, stats: { files_changed: s.files.length, lines_added: s.added, lines_removed: s.removed, files: s.files, functions_modified: ['get_user'] } }; },
  'POST /diff/pr-description': (_, b) => { must(b, 'diff_text'); const s = stats(b.diff_text); return { pr_description: `${NOTE}## Summary\nMakes user lookup asynchronous.\n\n## Checklist\n- [ ] Tests added`, stats: { files_changed: s.files, lines_added: s.added, lines_removed: s.removed, total_files: s.files.length } }; },
  'POST /deps/analyze': (_, b) => {
    const names = [...(b.file_content || '').matchAll(/^([\w.-]+)==([\w.]+)/gm)];
    if (!names.length) throw new Fail(400, 'No dependencies found in the provided file content.');
    const dependencies = names.map(([, name, current_version], i) => ({ name, current_version, cves_checked: i !== 2, latest_version: i % 2 ? current_version : '99.0.0', license: 'MIT', last_release_date: day(i * 300 + 5), days_since_release: i * 300 + 5, cves: i === 1 ? [{ id: 'SAMPLE-0001', cve_ids: [], severity: 'HIGH', summary: 'Sample advisory from the mock server', published: day(30) }] : [] }));
    return { dependencies, total: dependencies.length, cve_count: dependencies.reduce((n, d) => n + d.cves.length, 0), unchecked_count: dependencies.filter((d) => !d.cves_checked).length, analysis: `${NOTE}## Risk Score\nScore: 35/100\n\n## Action Plan\n1. Upgrade the flagged package` };
  },
  'POST /architecture/check': (_, b) => { must(b, 'repo_id', 'new_code', 'new_file_path'); need(b.repo_id); return { review: `${NOTE}## Violations\n\`[LINE 1] [logging_style]\` no log line at the start of the function\n\n## Score\n82/100`, patterns_used: 3, file: b.new_file_path }; },
  'GET /architecture/patterns/:id': ({ id }) => { need(id); return { repo_id: id, patterns: [], total: 0, hint: '' }; },
  'POST /architecture/detect-patterns/:id': ({ id }) => { source(id); const patterns = [['naming_conventions', 'Functions use snake_case and classes PascalCase'], ['error_handling', 'Routes raise HTTPException with a detail message'], ['logging_style', 'Each route logs its input first']].map(([pattern_type, description]) => ({ pattern_type, description, example_file: 'orders/checkout.py' })); return { repo_id: id, patterns_detected: patterns.length, patterns }; },
  'POST /onboard/tour': (_, b) => { must(b, 'repo_id', 'role'); need(b.repo_id); return { guide: `${NOTE}## Overview\nA small shop, seen from the **${b.role}** side.\n\n## Top 3 Files to Read First\n1. \`orders/checkout.py\`\n2. \`payments/charge.py\`\n3. \`web/cart.js\`` }; },
  'POST /onboard/explain': (_, b) => { must(b, 'repo_id', 'file_path', 'line_start', 'line_end'); if (!need(b.repo_id).files_available) throw new Fail(404, `File not found or unreadable: ${b.file_path}`); return { explanation: `${NOTE}## What This Code Does\nCharges an order and returns the receipt number.` }; },
  'POST /security/scan': (_, b) => {
    if (!b.code && !b.repo_id) throw new Fail(422, 'Provide either repo_id (scan full repo) or code + language (scan snippet).');
    const findings = b.code ? scan(b.code, '<snippet>') : source(b.repo_id) && scan('import os\nDEBUG = True\napi_key = "sample-value-only"', 'settings.py');
    const risk_score = findings.reduce((n, f) => n + { HIGH: 10, MEDIUM: 5 }[f.severity], 0);
    if (b.repo_id) scans.set(b.repo_id, [{ id: randomUUID(), repo_id: b.repo_id, findings, risk_score, scanned_at: now() }, ...(scans.get(b.repo_id) || [])]);
    return { repo_id: b.repo_id || '', findings, total_findings: findings.length, files_scanned: b.code ? 1 : 70, risk_score, ai_summary: findings.length ? `${NOTE}Grade C. The top risk is a credential written into the code.` : 'No security findings detected.' };
  },
  'GET /security/history/:id': ({ id }) => { need(id); const s = scans.get(id) || []; return { repo_id: id, scans: s, total: s.length }; },
  'POST /tests/generate': (_, b) => { if (!b.code_snippet && !(b.repo_id && b.target_file_path)) throw new Fail(422, 'Provide code_snippet OR (repo_id + target_file_path).'); return { tests: '# Sample output from the mock server\nimport pytest\n\n\ndef test_splits_two_names():\n    assert split_name("Ada Lovelace") == ("Ada", "Lovelace")', language: b.language || 'python', file: b.target_file_path || '<snippet>' }; },
  'POST /tests/stale': (_, b) => { source(b.repo_id); return { repo_id: b.repo_id, total: 1, stale_tests: [{ test_file: 'tests/test_charge.py', test_function: 'test_charge_usd', reason: 'Sample finding: charge now takes a gateway argument.', original_function: 'charge' }] }; },
  'POST /review/inline': (_, b) => { must(b, 'repo_id', 'file_path', 'code'); need(b.repo_id); return { review: `${NOTE}## Issues\n\`[line 4] [WARNING]\` the gateway call has no timeout\n\n## Scores\n| Readability | Correctness | Performance | Maintainability |\n|---|---|---|---|\n| 88 | 74 | 80 | 85 |`, context_chunks_used: 5 }; },
  'POST /review/chat': (_, b) => { must(b, 'repo_id', 'message'); need(b.repo_id); const t = `${NOTE}Start with \`payments/charge.py\`, because it handles money and has a single test.\n\n${CODE}`; return events(t, { conversation_id: chatTurn(b, t) }); },
  'POST /pair/chat': (_, b) => { must(b, 'repo_id', 'message'); need(b.repo_id); const reply = `${NOTE}Here is a version that follows \`payments/charge.py\`.\n\n${CODE}`; return { reply, conversation_id: chatTurn(b, reply) }; },
  'GET /review/conversations/:id': ({ id }) => conversations(id),
  'GET /pair/conversations/:id': ({ id }) => conversations(id),
  'GET /review/conversation/:id': ({ id }) => getChat(id),
  'GET /pair/conversation/:id': ({ id }) => getChat(id),
  'DELETE /review/conversation/:id': ({ id }) => dropChat(id),
  'DELETE /pair/conversations/:id': ({ id }) => dropChat(id),
  'POST /timemachine/query': (_, b) => { must(b, 'repo_id', 'question', 'as_of_date'); source(b.repo_id); const h = (s) => Buffer.from(s).toString('base64'); return events(`${NOTE}## What Changed\n- Errors used to be strings and are now typed\n\n## Impact\nCallers can tell a refusal from a timeout.`, {}, { 'X-Historical-Answer': h('Errors were returned as plain strings — “declined”.'), 'X-Current-Answer': h('Errors are raised as `PaymentError`.') }); },
  'POST /trends/quality': (_, b) => { source(b.repo_id); metrics.set(b.repo_id, Array.from({ length: 14 }, (_x, i) => ({ date: day((13 - i) * 2), commit_hash: (0xabc1230 + i * 7919).toString(16), avg_function_length: 18 + Math.sin(i / 2) * 3, cyclomatic_complexity: 6 + i * 0.3, todo_count: 12 - Math.floor(i / 3), undocumented_functions: 40 - i, duplicate_blocks: i % 4 }))); return { analysis: `${NOTE}**Strength:** functions stay short.\n\n**Main Risk:** complexity rises steadily.`, data_points: 14 }; },
  'GET /trends/history/:id': ({ id }, _, q) => { need(id); return { repo_id: id, days_back: Number(q.get('days_back') || 30), time_series: metrics.get(id) || [] }; },
  'POST /adr/generate': (_, b) => { need(b.repo_id); const adrs = ['Use a payment gateway interface', 'Move carts to Redis'].map((title, i) => ({ title, filename: `000${i + 1}-sample.md`, content: `# ADR-000${i + 1}: ${title}\n\n${NOTE}## Status\nAccepted\n\n## Context\nSample context.`, inferred_date: day(90 * (i + 1)), confidence_score: 0.86 - i * 0.2 })); return { repo_id: b.repo_id, adrs, folder_structure: {}, total: adrs.length }; },
  'POST /commits/message': (_, b) => { must(b, 'repo_id'); return { subject: 'feat(api): return 404 for missing users', body: 'Sample message from the mock server.', breaking_changes: 'get_user must now be awaited', issue_keywords: 'none' }; },
  'POST /commits/history-analysis': (_, b) => { source(b.repo_id); return { repo_id: b.repo_id, quality_score: 72, issues: ['Sample: four subjects only say “fix”'], recommendations: ['Sample: add a scope to each subject'], commits_analyzed: Math.min(b.limit || 50, 48) }; },
  'POST /contact': (_, b) => { must(b, 'name', 'email', 'message'); return { status: 'success', message: 'Message logged (Brevo API key not configured).' }; },
  'GET /auth/me': () => ({ ok: true, user: USER, token: 'mock' }),
  'POST /auth/session': (_, b) => { must(b, 'pat'); if (b.pat !== 'mock') throw new Fail(401, 'The mock server cannot check GitHub tokens. Type the word mock to sign in.'); return { ok: true, user: USER }; },
  'DELETE /auth/session': () => ({ ok: true, message: 'Logged out successfully.' }),
};
const table = Object.entries(routes).map(([k, fn]) => {
  const [method, path] = k.split(' ');
  return { method, fn, re: new RegExp(`^/api/v1${path.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`) };
});

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const signIn = url.pathname === '/api/v1/auth/session';
  const send = (status, body) => {
    const cookie = signIn && status === 200 && { 'Set-Cookie': `mock_signed_out=1; Path=/; Max-Age=${req.method === 'DELETE' ? 86400 : 0}` };
    res.writeHead(status, { 'Content-Type': 'application/json', ...cookie }); res.end(JSON.stringify(body));
  };
  if (url.pathname === '/health') return send(200, { status: 'ok', ai_env: 'development', db_env: 'development', ai_available: true, version: 'mock' });
  const hit = table.find((r) => r.method === req.method && r.re.test(url.pathname));
  if (!hit) return send(404, { detail: 'Not Found' });
  const open = signIn || url.pathname === '/api/v1/contact';
  if (!open && /mock_signed_out=1/.test(req.headers.cookie)) return send(401, { detail: 'Sign in with GitHub to continue.' });
  try {
    let raw = '';
    for await (const c of req) raw += c;
    const out = hit.fn(url.pathname.match(hit.re).groups || {}, raw ? JSON.parse(raw) : {}, url.searchParams);
    if (req.method === 'POST') await sleep(WAIT);
    if (!out.sse) return send(200, out);
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', ...out.headers });
    for (const e of out.sse) { res.write(`data: ${JSON.stringify(e)}\n\n`); await sleep(25); }
    return res.end('data: [DONE]\n\n');
  } catch (e) {
    return send(e.status || 500, { detail: e.status ? e.detail : String(e) });
  }
}).listen(PORT, () => console.log(`Mock ASTraMind API on http://localhost:${PORT}`));
