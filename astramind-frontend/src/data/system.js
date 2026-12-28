export const REPO_URL = 'https://github.com/ishaanv18/astramind';

export const STAGES = [
  { title: 'Clone', text: 'Give it a GitHub address or a folder. It takes the last 100 commits and skips what nobody wrote by hand: node_modules, build output, images, lock files and anything over 500 KB.' },
  { title: 'Parse', text: 'Tree-sitter turns each file into a syntax tree, so a function is known to be a function. Python, JavaScript, Java, Go and Rust have full grammars. TypeScript borrows the JavaScript one, and the rest fall back to pattern matching.' },
  { title: 'Chunk', text: 'Files are cut into windows of 40 lines. Each window repeats the last 5 lines of the one before, so nothing is lost at a cut. Every chunk is tagged with the function it sits in.' },
  { title: 'Embed', text: 'A small model, all-MiniLM-L6-v2, reads each chunk and writes 384 numbers that stand for its meaning. It runs on the server itself, 20 chunks at a time to stay inside 512 MB of memory.' },
  { title: 'Retrieve', text: 'Your question gets 384 numbers too. The chunks that point in the same direction are the ones worth reading, and only those are handed to the language model.' },
];

export const MODES = {
  development: {
    label: 'On your laptop',
    note: 'AI_ENV and DB_ENV set to development. Nothing leaves your machine except calls to GitHub and the package registries.',
    model: ['Ollama', 'deepseek-coder:6.7b'],
    vectors: ['ChromaDB', 'a folder on disk'],
    database: ['SQLite', 'astramind.db'],
    cache: ['Memory', 'a Python dictionary'],
  },
  production: {
    label: 'In production',
    note: 'The same code with both variables set to production. The routers never know which one they are talking to.',
    model: ['Groq', 'llama-3.3-70b-versatile'],
    vectors: ['Qdrant Cloud', 'cosine distance'],
    database: ['Neon Postgres', 'through asyncpg'],
    cache: ['Upstash Redis', 'progress kept 24 hours'],
  },
};

export const TABLES = [
  ['repositories', 'One row per indexed repository: name, path, owner, language counts, totals'],
  ['indexed_files', 'Every file with its language, function count and chunk count'],
  ['conversations', 'Review and pair chats, messages included'],
  ['quality_metrics', 'Five measurements per sampled commit'],
  ['security_scans', 'Findings and risk score of each repository scan'],
  ['repo_patterns', 'The architectural habits learned from sample files'],
];

export const PROGRESS = [
  { from: 0, to: 50, name: 'Parse', text: 'Every file is read, parsed and cut into chunks.' },
  { from: 50, to: 90, name: 'Embed and upload', text: 'Batches of 20 chunks are embedded, stored and freed from memory.' },
  { from: 90, to: 100, name: 'Save', text: 'File records are written in one bulk insert, then the totals.' },
];

export const STACK = [
  ['Interface', 'React, React Router, Motion, Vite'],
  ['API', 'FastAPI on Uvicorn, Pydantic schemas, SlowAPI rate limits'],
  ['Parsing', 'Tree-sitter with GitPython for history and blame'],
  ['Embeddings', 'fastembed running all-MiniLM-L6-v2 on ONNX'],
  ['Language models', 'Ollama locally, Groq in production'],
  ['Storage', 'SQLAlchemy over SQLite or Postgres, ChromaDB or Qdrant'],
  ['Hosting', 'Docker on Render for the API, Vercel for the interface'],
];

export const ENV = [
  ['AI_ENV', 'development', 'development uses Ollama, production uses Groq'],
  ['GROQ_API_KEY', '', 'Needed when AI_ENV is production'],
  ['GROQ_MODEL', 'llama-3.3-70b-versatile', 'Any chat model Groq serves'],
  ['OLLAMA_BASE_URL', 'http://localhost:11434', 'Where Ollama listens'],
  ['OLLAMA_MODEL', 'deepseek-coder:6.7b', 'Pull it first with ollama pull'],
  ['DB_ENV', 'development', 'development uses SQLite and ChromaDB'],
  ['DATABASE_URL', 'sqlite+aiosqlite:///./astramind.db', 'A Postgres address in production'],
  ['CHROMADB_PATH', './chromadb_data', 'Local vector files'],
  ['QDRANT_URL', '', 'Qdrant cluster address, production only'],
  ['QDRANT_API_KEY', '', 'Qdrant key, production only'],
  ['REDIS_URL', '', 'Leave empty to keep progress in memory'],
  ['REPOS_STORAGE_PATH', './repos', 'Where clones are kept until you delete them'],
  ['MAX_FILE_SIZE_KB', '500', 'Larger files are skipped'],
  ['ALLOW_LOCAL_REPOS', '', 'Index folders on the server’s machine. When empty, only a development backend allows it'],
  ['ALLOWED_ORIGINS', 'http://localhost:5173', 'Addresses allowed to call the API, comma separated'],
  ['BREVO_API_KEY', '', 'Sends contact form email. Without it messages are only logged'],
];

export const LESSONS = [
  { title: 'The CORS error that was a crash', commits: '82e3fc3, 79afe11',
    text: 'Indexing a large repository failed in the browser with a CORS error. The real cause was the server running out of its 512 MB and dying before it could send headers. Embedding in batches of 100 helped. Batches of 20, with memory freed after each, fixed it.' },
  { title: '262 network calls became 2', commits: '09c99b5',
    text: 'The first indexer embedded, uploaded and saved one file at a time. Collecting everything first and writing in bulk cut a 131-file repository from 262 round trips to 2. Batched uploads later raised that a little, in exchange for not crashing.' },
  { title: 'Three gigabytes of PyTorch, removed', commits: 'b87d81c',
    text: 'The same embedding model runs on ONNX through fastembed. The vectors match, the install is about 200 MB and memory use fell from around 400 MB to 50.' },
];

export const ROADMAP = [
  ['Access', ['GitHub OAuth in place of tokens', 'Shared team workspaces', 'Roles for admins, developers and readers']],
  ['Freshness', ['Re-index on every push through webhooks', 'One-command setup with Docker Compose']],
  ['Reach', ['Ask across several repositories at once', 'Review comments posted straight to pull requests', 'A VS Code extension', 'Questions from Slack and Teams']],
  ['Depth', ['Read diagrams as well as code', 'Models tuned on a team’s own codebase', 'Notes that stay attached to code']],
];

export const PEOPLE = [
  ['You just joined', 'Ask where payments are handled instead of interrupting someone who knows.', 'onboarding'],
  ['You run five projects', 'Come back after three months and pick up where you stopped.', 'ask'],
  ['You lead the team', 'Clear the review queue and the audit list without buying another tool.', 'security'],
  ['You contribute to open source', 'Index any public repository and find your way around before the first pull request.', 'search'],
];
