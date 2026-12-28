import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

const CASES = [
  {
    q: 'How does sign-in work?',
    sources: [
      ['routers/auth.py', 'create_session', 'response.set_cookie(key=COOKIE_NAME, value=pat, httponly=True, …)'],
      ['routers/auth.py', 'get_me', 'pat = request.cookies.get(COOKIE_NAME)'],
      ['routers/auth.py', 'destroy_session', 'response.delete_cookie(key=COOKIE_NAME, path="/", …)'],
    ],
    a: ['create_session checks your GitHub token against the GitHub API, then keeps it in an HTTP-only cookie for seven days.', 'When the page reloads, get_me reads that cookie and fetches your profile again.', 'Signing out calls destroy_session, which deletes it.'],
  },
  {
    q: 'What happens when the model fails?',
    sources: [
      ['ai_client.py', 'call_with_retry', 'wait = 2 ** attempt'],
      ['ai_client.py', 'is_available', 'return bool(settings.GROQ_API_KEY)'],
      ['main.py', 'lifespan', 'logger.warning("⚠ AI backend NOT available — check Ollama/Groq config")'],
    ],
    a: ['call_with_retry tries three times, waiting one, two and then four seconds, and raises the last error if all three fail.', 'is_available only confirms that a key is set in production, not that it works.', 'A missing model never stops startup. It is logged as a warning.'],
  },
  {
    q: 'What keeps huge files out?',
    sources: [
      ['config.py', 'Settings', 'MAX_FILE_SIZE_KB: int = Field(default=500)'],
      ['parser/tree_sitter_parser.py', 'walk_repo', 'SKIP_DIRS = frozenset({".git", "node_modules", …})'],
      ['parser/embedder.py', 'embed_batch', 'truncated = [t[:MAX_CHARS] for t in texts]'],
    ],
    a: ['The limit is 500 KB per file and lives in Settings, so an environment variable can change it.', 'walk_repo applies it and also skips whole folders such as node_modules.', 'As a last guard, embed_batch cuts any chunk at 8,000 characters.'],
  },
];

export default function AskDemo() {
  const [n, setN] = useState(0);
  const [hot, setHot] = useState(null);
  const c = CASES[n];
  return (
    <div className="ask-demo">
      <div className="ask-qs" role="group" aria-label="Example questions">
        {CASES.map((x, i) => (
          <button key={x.q} type="button" aria-pressed={i === n} onClick={() => { setN(i); setHot(null); }}>{x.q}</button>
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={n} className="ask-body" exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
          <div className="ask-answer">
            {c.a.map((s, i) => (
              <motion.p
                key={s} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.35 + i * 0.22 }}
                className={hot === i ? 'is-hot' : ''} onMouseEnter={() => setHot(i)} onMouseLeave={() => setHot(null)}
              >{s} <sup>{i + 1}</sup></motion.p>
            ))}
          </div>
          <ol className="ask-sources">
            {c.sources.map(([file, fn, code], i) => (
              <motion.li
                key={file + fn} initial={{ opacity: 0, x: 40 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1, type: 'spring', stiffness: 160, damping: 20 }}
                className={hot === i ? 'is-hot' : ''} onMouseEnter={() => setHot(i)} onMouseLeave={() => setHot(null)}
              >
                <span className="src-n">{i + 1}</span>
                <div><strong>{file}</strong> <span>{fn}</span><code>{code}</code></div>
              </motion.li>
            ))}
          </ol>
        </motion.div>
      </AnimatePresence>
      <p className="ask-note">Written by hand from ASTraMind’s own source, to show the shape of an answer. In the app it comes from your repository.</p>
    </div>
  );
}
