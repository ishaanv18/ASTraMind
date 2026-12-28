// In development VITE_API_URL is empty and Vite proxies /api/v1 to the backend.
const ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const BASE = `${ORIGIN}/api/v1`;

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

const readDetail = (body, status) => {
  if (status === 429) return 'The backend allows 60 requests a minute for each route. Wait a moment and try again.';
  const d = body?.detail ?? body?.error ?? body?.message;
  if (Array.isArray(d)) return d.map((e) => `${(e.loc || []).slice(1).join('.')}: ${e.msg}`).join('; ');
  if (d) return String(d);
  if (status >= 502) return 'The backend is not answering. Check that it is running, then try again.';
  return `The backend returned an error (HTTP ${status}).`;
};

async function request(url, { method = 'GET', body, signal } = {}) {
  let res;
  try {
    res = await fetch(url, {
      method,
      signal,
      credentials: 'include',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new ApiError('Could not reach the backend. Check that it is running, then try again.', 0);
  }
  if (!res.ok) {
    const parsed = await res.json().catch(() => null);
    if (res.status === 401) window.dispatchEvent(new Event('astramind-signed-out'));
    // Vite answers a dead proxy target with a bare 500 and no JSON body.
    if (!parsed && res.status === 500) throw new ApiError(readDetail(null, 502), 502);
    throw new ApiError(readDetail(parsed, res.status), res.status);
  }
  return res;
}

const json = async (path, opts) => {
  const res = await request(BASE + path, opts);
  return res.json().catch(() => {
    throw new ApiError('The backend sent a reply that is not JSON. Check VITE_API_URL.', res.status);
  });
};
const post = (path, body, signal) => json(path, { method: 'POST', body, signal });
const del = (path) => json(path, { method: 'DELETE' });

// Reads a server-sent event stream as it arrives. onChunk receives each parsed payload.
async function stream(path, body, onChunk, signal) {
  const res = await request(BASE + path, { method: 'POST', body, signal });
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const handle = (line) => {
    if (!line.startsWith('data:')) return;
    const raw = line.slice(5).trim();
    if (!raw || raw === '[DONE]') return;
    const data = JSON.parse(raw);
    if (data.error) throw new ApiError(data.error, 502);
    onChunk(data);
  };
  for (;;) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split('\n');
    buffer = done ? '' : lines.pop();
    lines.forEach(handle);
    if (done) break;
  }
  return res.headers;
}

const q = (params) => new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString();

export const api = {
  health: async () => (await request(`${ORIGIN}/health`)).json(),

  login: (pat) => post('/auth/session', { pat }),
  me: () => json('/auth/me'),
  logout: () => del('/auth/session'),

  repos: () => json('/index/repositories'),
  indexRepo: (body) => post('/index/repository', body),
  indexStatus: (id) => json(`/index/status/${id}`),
  deleteRepo: (id) => del(`/index/repository/${id}`),

  search: (params, signal) => json(`/search?${q(params)}`, { signal }),
  ask: (body, s) => post('/ask', body, s),
  nlQuery: (body, s) => post('/nl/query', body, s),

  debugAnalyze: (body, s) => post('/debug/analyze', body, s),
  debugSynthesize: (body, s) => post('/debug/synthesize', body, s),

  diffAnalyze: (body, s) => post('/diff/analyze', body, s),
  prDescription: (body, s) => post('/diff/pr-description', body, s),

  deps: (body, s) => post('/deps/analyze', body, s),

  archCheck: (body, s) => post('/architecture/check', body, s),
  archPatterns: (id) => json(`/architecture/patterns/${id}`),
  archDetect: (id) => post(`/architecture/detect-patterns/${id}`),

  tour: (body, s) => post('/onboard/tour', body, s),
  explain: (body, s) => post('/onboard/explain', body, s),

  securityScan: (body, s) => post('/security/scan', body, s),
  securityHistory: (id) => json(`/security/history/${id}`),

  testsGenerate: (body, s) => post('/tests/generate', body, s),
  testsStale: (body, s) => post('/tests/stale', body, s),

  reviewInline: (body, s) => post('/review/inline', body, s),
  reviewChat: (body, onChunk, s) => stream('/review/chat', body, onChunk, s),
  pairChat: (body, s) => post('/pair/chat', body, s),
  // Review and pair chats share one table, so one set of calls covers both.
  conversations: (repoId) => json(`/pair/conversations/${repoId}`),
  conversation: (id) => json(`/pair/conversation/${id}`),
  deleteConversation: (id) => del(`/pair/conversations/${id}`),

  timeMachine: (body, onChunk, s) => stream('/timemachine/query', body, onChunk, s),

  trends: (body, s) => post('/trends/quality', body, s),
  trendHistory: (id, days_back) => json(`/trends/history/${id}?${q({ days_back })}`),

  adr: (body, s) => post('/adr/generate', body, s),

  commitMessage: (body, s) => post('/commits/message', body, s),
  commitHistory: (body, s) => post('/commits/history-analysis', body, s),

  contact: (body) => post('/contact', body),
};

// Several routes answer HTTP 200 with the failure written into the text field.
const AI_FAILURE =
  /^\s*(AI (error|analysis failed|call failed|summary failed)|Review failed|Architecture check failed|Test generation failed|PR description generation failed|Synthesis failed)\s*:/i;
export const aiFailure = (text) => (typeof text === 'string' && AI_FAILURE.test(text) ? text.trim() : null);
