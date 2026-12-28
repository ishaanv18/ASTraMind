import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { layout, parse } from '../lib/miniAst';

const COLS = 38;
const SAMPLES = [
  'if score > 0.4: return answer',
  'chunks = vector.query(repo_id, emb)',
  'raise HTTPException(404, detail=msg)',
];
const LEAF = 'M0 0C-7 -4 -8 -13 0 -20C8 -13 7 -4 0 0Z';

const branch = (a, b) => {
  const mid = (a.py + b.py) / 2;
  return `M${a.px} ${a.py}C${a.px} ${mid} ${b.px} ${mid} ${b.px} ${b.py}`;
};
const tail = (a, b) => {
  const mid = (a.py + b.py) / 2;
  return `C${a.px} ${mid} ${b.px} ${mid} ${b.px} ${b.py}`;
};

export default function LiveTree() {
  const still = useReducedMotion();
  const [src, setSrc] = useState(SAMPLES[0]);
  const [hover, setHover] = useState(null);
  const [box, setBox] = useState({ w: 0, h: 320 });
  const wrap = useRef(null);

  useEffect(() => {
    const measure = () => {
      const w = wrap.current.clientWidth;
      setBox({ w, h: Math.round(Math.min(w * 0.62, Math.max(230, window.innerHeight * 0.4))) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrap.current);
    return () => ro.disconnect();
  }, []);

  const { tokens, nodes, byId, root } = useMemo(() => {
    const parsed = parse(src);
    return { ...parsed, ...layout(parsed.root) };
  }, [src]);

  const { w, h } = box;
  const font = Math.min(42, w / (COLS * 0.602));
  const cw = font * 0.6;
  const pad = (w - src.length * cw) / 2;
  const crown = h * 0.84;
  nodes.forEach((n) => {
    n.px = Math.round((pad + n.x * cw) * 10) / 10;
    n.py = Math.round((26 + n.y * (crown - 26)) * 10) / 10;
  });
  const ground = { px: w / 2, py: h };

  // Labels that would collide on the same level are left out, widest subtree first.
  const labels = useMemo(() => {
    const placed = [];
    return nodes.filter((n) => !n.token && n.parentId).sort((a, b) => b.leaves - a.leaves).filter((n) => {
      const half = n.type.length * 3.7 + 8;
      const clash = placed.some((p) => Math.abs(p.y - n.py) < 17 && Math.abs(p.x - n.px) < p.half + half);
      if (clash || n.px - half < 0 || n.px + half > w) return false;
      placed.push({ x: n.px, y: n.py, half });
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes, w, h]);

  const lineage = useMemo(() => {
    if (hover == null) return null;
    let n = nodes.find((x) => x.token?.index === hover);
    const ids = [];
    while (n) { ids.push(n.id); n = byId[n.parentId]; }
    return ids;
  }, [hover, nodes, byId]);
  const lit = new Set(lineage || []);

  const grow = (n) => (still ? 0 : (1 - n.y) * 1.1);
  const sap = still ? [] : nodes.filter((n) => n.token && n.token.kind !== 'punct').map((n) => {
    let d = `M${n.px} ${n.py}`;
    let cur = n;
    while (byId[cur.parentId]) { d += tail(cur, byId[cur.parentId]); cur = byId[cur.parentId]; }
    return { id: n.id, d: d + tail(cur, ground) };
  });

  return (
    <div className="live-tree" ref={wrap}>
      <div className="lt-code" style={{ fontSize: font, height: font * 1.7 }}>
        {tokens.map((t) => (
          <motion.span
            key={t.index} className={`tok tok-${t.kind}${lit.size && t.index === hover ? ' is-lit' : ''}`}
            style={{ left: pad + t.start * cw }} aria-hidden="true"
            initial={still ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: still ? 0 : 1 + t.index * 0.03 }}
          >{t.text}</motion.span>
        ))}
        <input
          value={src} maxLength={COLS} spellCheck="false" autoComplete="off" autoCapitalize="off"
          aria-label="A line of Python to parse"
          onChange={(e) => { setSrc(e.target.value); setHover(null); }}
          onMouseMove={(e) => {
            const x = (e.clientX - e.currentTarget.getBoundingClientRect().left - pad) / cw;
            setHover(tokens.find((t) => x >= t.start && x < t.end)?.index ?? null);
          }}
          onMouseLeave={() => setHover(null)}
        />
      </div>

      {w > 0 && (
        <svg width={w} height={h} role="img" aria-label="The syntax tree of the line above">
          {nodes.filter((n) => n.parentId).sort((a, b) => a.h - b.h).map((n) => {
            const p = byId[n.parentId];
            return (
              <motion.path
                key={n.id} className={`branch${lit.has(n.id) ? ' is-lit' : ''}${lineage && !lit.has(n.id) ? ' is-dim' : ''}`}
                strokeWidth={n.token ? 1.6 : 1.4 + Math.sqrt(n.leaves) * 1.5}
                initial={still ? false : { pathLength: 0, d: branch(p, n) }}
                animate={{ pathLength: 1, d: branch(p, n) }}
                transition={{ d: { type: 'spring', stiffness: 170, damping: 22 }, pathLength: { duration: 0.55, delay: grow(p), ease: 'easeOut' } }}
              />
            );
          })}
          <motion.path
            className={`branch${lit.size ? ' is-lit' : ''}`} strokeWidth={3 + Math.sqrt(root.leaves) * 1.7}
            initial={still ? false : { pathLength: 0, d: branch(ground, root) }}
            animate={{ pathLength: 1, d: branch(ground, root) }}
            transition={{ d: { type: 'spring', stiffness: 170, damping: 22 }, pathLength: { duration: 0.4 } }}
          />
          {sap.map((s, i) => (
            <circle key={s.id + s.d} r="3" className="sap" opacity="0">
              <animateMotion dur="2.6s" begin={`${2 + i * 0.55}s`} repeatCount="indefinite" path={s.d} calcMode="spline" keyTimes="0;1" keySplines=".4 0 .6 1" />
              <animate attributeName="opacity" values="0;1;1;0" dur="2.6s" begin={`${2 + i * 0.55}s`} repeatCount="indefinite" />
            </circle>
          ))}
          {nodes.filter((n) => n.token).map((n) => (
            <motion.g
              key={n.id} initial={still ? false : { scale: 0, x: n.px, y: n.py }} animate={{ scale: n.token.kind === 'punct' ? 0.45 : 1, x: n.px, y: n.py }}
              transition={{ type: 'spring', stiffness: 170, damping: 18, scale: { delay: still ? 0 : 0.95 + n.token.index * 0.03, type: 'spring', stiffness: 260, damping: 14 } }}
              style={{ originX: '0px', originY: '0px', transformBox: 'view-box' }}
            >
              <path d={LEAF} className={`leaf leaf-${n.token.kind}`} transform={`rotate(${((n.token.index * 37) % 50) - 25})`} />
            </motion.g>
          ))}
          {labels.map((n) => (
            <motion.text
              key={n.id} className={`node-label${lit.has(n.id) ? ' is-lit' : ''}${n.type === 'ERROR' ? ' is-error' : ''}`} textAnchor="middle"
              initial={still ? false : { opacity: 0, x: n.px, y: n.py + 4 }} animate={{ opacity: 1, x: n.px, y: n.py + 4 }}
              transition={{ opacity: { delay: grow(n) + 0.3 }, type: 'spring', stiffness: 170, damping: 22 }}
            >{n.type}</motion.text>
          ))}
        </svg>
      )}

      <div className="lt-foot">
        <p>Click the line and change it. The tree is parsed as you type.</p>
        <div className="lt-samples">
          {SAMPLES.map((s, i) => (
            <button key={s} type="button" className={src === s ? 'is-on' : ''} onClick={() => { setSrc(s); setHover(null); }}>
              {['Condition', 'Call', 'Error'][i]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
