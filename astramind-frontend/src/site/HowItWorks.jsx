import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { MODES, PROGRESS, STACK, TABLES } from '../data/system';

const SERVICES = [
  { id: 'model', title: 'Language model', role: 'Writes answers, reviews and reports from the code it is given.', via: 'ai_client.py' },
  { id: 'vectors', title: 'Vector store', role: 'Holds one collection per repository and finds the nearest chunks.', via: 'vector_client.py' },
  { id: 'database', title: 'Database', role: 'Keeps repositories, files, chats, scans and measurements.', via: 'database_client.py' },
  { id: 'cache', title: 'Cache', role: 'Tracks indexing progress so the browser can follow it.', via: 'cache_client.py' },
];

function SystemMap() {
  const [mode, setMode] = useState('development');
  const m = MODES[mode];
  return (
    <div className="sysmap">
      <div className="switch" role="group" aria-label="Environment">
        {Object.entries(MODES).map(([k, v]) => (
          <button key={k} type="button" aria-pressed={k === mode} onClick={() => setMode(k)}>
            {k === mode && <motion.span layoutId="sys-pill" className="ti-pill" />}<span>{v.label}</span>
          </button>
        ))}
      </div>
      <div className="sys-trunk">
        <div className="sys-node"><strong>Browser</strong><span>This React app</span></div>
        <span className="sys-link">HTTP and event streams</span>
        <div className="sys-node sys-api"><strong>FastAPI</strong><span>18 routers, 60 requests a minute per address and route</span></div>
      </div>
      <svg className="sys-branches" viewBox="0 0 1000 110" preserveAspectRatio="none" aria-hidden="true">
        {[125, 375, 625, 875].map((x, i) => (
          <motion.path key={`${x}${mode}`} d={`M500 0C500 70 ${x} 40 ${x} 110`} initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 0.6, delay: i * 0.07 }} />
        ))}
      </svg>
      <div className="sys-services">
        {SERVICES.map((s) => (
          <div key={s.id} className="sys-node">
            <span>{s.title}</span>
            <AnimatePresence mode="wait" initial={false}>
              <motion.strong key={mode} initial={{ rotateX: 80, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} exit={{ rotateX: -80, opacity: 0 }} transition={{ duration: 0.18 }}>
                {m[s.id][0]}<small>{m[s.id][1]}</small>
              </motion.strong>
            </AnimatePresence>
            <p>{s.role}</p>
            <code>{s.via}</code>
          </div>
        ))}
      </div>
      <p className="sys-note">{m.note}</p>
    </div>
  );
}

const ASK_STEPS = [
  ['Embed the question', 'The same model that read your code reads your question, so both land in the same space.'],
  ['Fetch the five nearest chunks', 'Cosine similarity ranks them. Pair programming fetches ten and review chat eight, because conversations need more context.'],
  ['Build the prompt', 'Each chunk is trimmed to 400 characters and labelled with its file and function.'],
  ['Answer from the code alone', 'The model is told to use only that context, cite paths and stay under 200 words.'],
];

export default function HowItWorks() {
  return (
    <div className="page">
      <header className="page-head">
        <h1>How it works</h1>
        <p>Two journeys explain the whole system. Code travels in once, when you index it. Questions travel through every time you ask.</p>
      </header>

      <section className="block">
        <h2>The parts</h2>
        <p className="lede">Every router talks to four services through one client file each. Two settings decide what stands behind them.</p>
        <SystemMap />
      </section>

      <section className="block">
        <h2>Code goes in</h2>
        <p className="lede">Indexing runs in the background and reports a percentage. This is what the number means.</p>
        <div className="prog">
          {PROGRESS.map((p, i) => (
            <motion.div key={p.name} style={{ flexGrow: p.to - p.from }} initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true, amount: 0.6 }} transition={{ delay: i * 0.45, duration: 0.45, ease: 'easeInOut' }}>
              <span>{p.to}%</span>
            </motion.div>
          ))}
        </div>
        <dl className="prog-key">{PROGRESS.map((p) => <div key={p.name}><dt>{p.name}</dt><dd>{p.text}</dd></div>)}</dl>
        <p className="aside">The server keeps its copy of a repository until you delete it, because tools such as the security scan and the time machine read the files and the git history. Only the person who indexed a repository can see it.</p>
      </section>

      <section className="block">
        <h2>Questions go through</h2>
        <ol className="ask-steps">
          {ASK_STEPS.map(([t, d], i) => (
            <motion.li key={t} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.5 }} transition={{ delay: i * 0.08 }}><h3>{t}</h3><p>{d}</p></motion.li>
          ))}
        </ol>
      </section>

      <section className="block two-col">
        <div>
          <h2>What is stored</h2>
          <dl className="rows">{TABLES.map(([k, v]) => <div key={k}><dt><code>{k}</code></dt><dd>{v}</dd></div>)}</dl>
          <p className="aside">Deleting a repository removes its vectors and every row that belongs to it.</p>
        </div>
        <div>
          <h2>What it is built with</h2>
          <dl className="rows">{STACK.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </div>
      </section>
    </div>
  );
}
