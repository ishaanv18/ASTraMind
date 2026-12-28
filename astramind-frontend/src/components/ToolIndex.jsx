import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { GROUPS, TOOLS } from '../data/tools';

export default function ToolIndex() {
  const [group, setGroup] = useState('find');
  return (
    <div className="tool-index">
      <div className="ti-questions" role="group" aria-label="What do you want to know?">
        {GROUPS.map((g) => (
          <button key={g.id} type="button" aria-pressed={g.id === group} onClick={() => setGroup(g.id)}>
            {g.id === group && <motion.span layoutId="ti-pill" className="ti-pill" transition={{ type: 'spring', stiffness: 300, damping: 28 }} />}
            <span>{g.question}</span>
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.ul key={group} className="ti-list" exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
          {TOOLS.filter((t) => t.group === group).map((t, i) => (
            <motion.li key={t.slug} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06, type: 'spring', stiffness: 180, damping: 22 }}>
              <Link to={`/tools#${t.slug}`}>
                <span className="ti-name">{t.name}</span>
                <span className="ti-line">{t.line}</span>
              </Link>
            </motion.li>
          ))}
        </motion.ul>
      </AnimatePresence>
    </div>
  );
}
