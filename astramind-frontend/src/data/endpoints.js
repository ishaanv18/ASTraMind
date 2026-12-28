// [method, path, summary, body or query fields, returns, extra]
// Field names end in * when required.
const g = (name, rows) => ({
  name,
  rows: rows.map(([method, path, summary, fields = '', returns = '', streams = false]) => ({
    method, path, summary, returns, streams,
    fields: fields ? fields.split(', ').map((f) => {
      const [k, type] = f.split(':');
      return { name: k.replace('*', ''), required: k.endsWith('*'), type };
    }) : [],
  })),
});

export const ENDPOINTS = [
  g('Indexing', [
    ['POST', '/index/repository', 'Clone or read a repository and start indexing it', 'repo_name*:string, github_url:string, repo_path:string', 'repo_id, message, status_url'],
    ['GET', '/index/status/{repo_id}', 'Follow an indexing job', '', 'status, percent, files_done, total_files, message, error'],
    ['GET', '/index/repositories', 'List your repositories', '', 'repositories[], total'],
    ['GET', '/index/repository/{repo_id}', 'Read one repository record', '', 'The repository record'],
    ['DELETE', '/index/repository/{repo_id}', 'Delete a repository and its vectors', '', 'deleted, warnings[]'],
  ]),
  g('Search and questions', [
    ['GET', '/search', 'Search by meaning', 'query*:string, repo_id*:string, top_k:1 to 50, language:string', 'results[], total'],
    ['POST', '/ask', 'Answer a question from the five closest chunks', 'question*:string, repo_id*:string', 'answer'],
    ['POST', '/nl/query', 'Search by meaning, structure or pattern', 'repo_id*:string, query*:string', 'intent_type, results[], total'],
  ]),
  g('Debugging', [
    ['POST', '/debug/analyze', 'Run the three specialist agents', 'error_message*:string, stack_trace:string, repo_id:string, affected_file:string', 'agent_1_logic, agent_2_runtime, agent_3_config, chunks_used'],
    ['POST', '/debug/synthesize', 'Combine the three readings into one verdict', 'error_message*:string, stack_trace:string, agent_1_logic:string, agent_2_runtime:string, agent_3_config:string', 'synthesis'],
    ['POST', '/debug/stream-synthesis', 'Run the agents again and combine them. Returns JSON despite its name', 'error_message*:string, stack_trace:string, repo_id:string, affected_file:string', 'synthesis'],
  ]),
  g('Diffs and commits', [
    ['POST', '/diff/analyze', 'Explain a diff and rate its risk', 'diff_text:string, repo_id:string, base_branch:string, compare_branch:string', 'analysis, stats'],
    ['POST', '/diff/pr-description', 'Write a pull request description', 'diff_text*:string, repo_id:string', 'pr_description, stats'],
    ['POST', '/commits/message', 'Write a Conventional Commits message', 'repo_id*:string, diff_text:string', 'subject, body, breaking_changes, issue_keywords'],
    ['POST', '/commits/history-analysis', 'Score recent commit messages', 'repo_id*:string, limit:1 to 500', 'quality_score, issues[], recommendations[], commits_analyzed'],
  ]),
  g('Dependencies', [
    ['POST', '/deps/analyze', 'Check versions and vulnerabilities, with a report', 'file_content:string, file_type:string, repo_id:string', 'dependencies[], total, cve_count, analysis'],
    ['POST', '/deps/metadata', 'The same table without the AI report', 'file_content*:string, file_type:string', 'dependencies[], total'],
  ]),
  g('Architecture', [
    ['POST', '/architecture/check', 'Check new code against learned patterns', 'repo_id*:string, new_code*:string, new_file_path*:string', 'review, patterns_used, file'],
    ['GET', '/architecture/patterns/{repo_id}', 'List learned patterns', '', 'patterns[], total'],
    ['POST', '/architecture/detect-patterns/{repo_id}', 'Learn the patterns again', '', 'patterns[], patterns_detected'],
    ['POST', '/adr/generate', 'Write decision records from git history', 'repo_id*:string', 'adrs[], folder_structure, total'],
  ]),
  g('Onboarding', [
    ['POST', '/onboard/tour', 'Write a tour for a role', 'repo_id*:string, role*:frontend | backend | fullstack | devops | new', 'guide'],
    ['POST', '/onboard/explain', 'Explain up to 200 lines of a file', 'repo_id*:string, file_path*:string, line_start*:number, line_end*:number', 'explanation'],
  ]),
  g('Security', [
    ['POST', '/security/scan', 'Scan a repository or a snippet', 'repo_id:string, code:string, language:string', 'findings[], total_findings, risk_score, ai_summary'],
    ['GET', '/security/history/{repo_id}', 'The last ten scans', '', 'scans[], total'],
  ]),
  g('Tests', [
    ['POST', '/tests/generate', 'Write a test file', 'code_snippet:string, language:string, repo_id:string, target_file_path:string', 'tests, language, file'],
    ['POST', '/tests/stale', 'Find tests that no longer match the code', 'repo_id*:string', 'stale_tests[], total'],
  ]),
  g('Review and pair programming', [
    ['POST', '/review/inline', 'Review a piece of code', 'repo_id*:string, file_path*:string, code*:string, cursor_line:number', 'review, context_chunks_used'],
    ['POST', '/review/chat', 'Discuss a review', 'repo_id*:string, message*:string, conversation_id:string', 'Events with content and conversation_id', true],
    ['GET', '/review/conversations/{repo_id}', 'List conversations', '', 'conversations[], total'],
    ['GET', '/review/conversation/{conv_id}', 'Read a conversation', '', 'The conversation with messages[]'],
    ['DELETE', '/review/conversation/{conv_id}', 'Delete a conversation', '', 'deleted'],
    ['POST', '/pair/chat', 'Send a message to the pair programmer', 'repo_id*:string, message*:string, conversation_id:string', 'reply, conversation_id'],
    ['GET', '/pair/conversations/{repo_id}', 'List conversations', '', 'conversations[], total'],
    ['GET', '/pair/conversation/{conv_id}', 'Read a conversation', '', 'The conversation with messages[]'],
    ['DELETE', '/pair/conversations/{conv_id}', 'Delete a conversation', '', 'deleted'],
  ]),
  g('History', [
    ['POST', '/timemachine/query', 'Compare an answer then and now', 'repo_id*:string, question*:string, as_of_date*:YYYY-MM-DD', 'Events with content', true],
    ['POST', '/trends/quality', 'Measure quality across recent commits', 'repo_id*:string, days_back:1 to 365', 'analysis, data_points'],
    ['GET', '/trends/history/{repo_id}', 'Stored measurements', 'days_back:number', 'time_series[]'],
  ]),
  g('Session and service', [
    ['POST', '/auth/session', 'Sign in with a GitHub token', 'pat*:string', 'user, plus an HTTP-only cookie'],
    ['GET', '/auth/me', 'Restore the session', '', 'user, token'],
    ['DELETE', '/auth/session', 'Sign out', '', 'ok, message'],
    ['POST', '/contact', 'Send a message to the team', 'name*:string, email*:string, message*:string', 'status, message'],
    ['GET', '/health', 'Service status. This one has no /api/v1 prefix', '', 'status, ai_env, db_env, ai_available, version'],
  ]),
];

export const ENDPOINT_COUNT = ENDPOINTS.reduce((n, s) => n + s.rows.length, 0);
