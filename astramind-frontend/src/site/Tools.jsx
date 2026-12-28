import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { GROUPS, TOOLS } from '../data/tools';

const NEEDS = { index: 'Uses the index', source: 'Reads files or history', paste: 'Works on pasted text' };

export default function Tools() {
  return (
    <div className="page">
      <header className="page-head">
        <h1>Sixteen tools, one index</h1>
        <p>What each one does, how it does it, and what you give and get.</p>
        <nav className="jump" aria-label="Tool groups">{GROUPS.map((g) => <a key={g.id} href={`#${g.id}`}>{g.name}</a>)}</nav>
      </header>
      {GROUPS.map((g) => (
        <section key={g.id} id={g.id} className="tool-group">
          <div className="tg-head"><h2>{g.name}</h2><p>{g.question}</p></div>
          <div className="tg-list">
            {TOOLS.filter((t) => t.group === g.id).map((t) => (
              <motion.article key={t.slug} id={t.slug} initial={{ '--grow': 0 }} whileInView={{ '--grow': 1 }} viewport={{ once: true, amount: 0.4 }} transition={{ duration: 0.7, ease: 'easeOut' }}>
                <h3>{t.name}</h3>
                <p className="tg-line">{t.line}</p>
                <p>{t.how}</p>
                <dl><div><dt>You give</dt><dd>{t.give}</dd></div><div><dt>You get</dt><dd>{t.get}</dd></div></dl>
                <div className="tg-foot">
                  <ul>{t.needs.map((n) => <li key={n} className={`need need-${n}`}>{NEEDS[n]}</li>)}</ul>
                  <Link className="link" to={`/app/${t.slug}`}>Open {t.name.toLowerCase()}</Link>
                </div>
              </motion.article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
