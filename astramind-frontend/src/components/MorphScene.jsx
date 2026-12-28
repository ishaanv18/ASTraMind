import { useEffect, useMemo, useRef, useState } from 'react';
import { useMotionValueEvent, useReducedMotion, useScroll } from 'motion/react';
import { layout, parse } from '../lib/miniAst';
import { STAGES } from '../data/system';

// 384 marks, one for each number in an embedding, rearranged for every stage.
const N = 384;
const LILAC = [205, 192, 226];
const LEAF = [111, 207, 151];
const POLLEN = [245, 184, 31];
const EMBER = [255, 122, 92];
const VIOLET = [160, 134, 224];

const rand = (i, s = 1) => {
  let h = Math.imul(i + 1, 374761393) ^ Math.imul(s + 1, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const mark = (x, y, w, h, c, a = 1) => ({ x, y, w, h, c, a });

function filesStage() {
  const depth = [0, 0, 1, 1, 1, 2, 2, 2, 1, 1, 0, 1, 1, 1, 2, 2, 1, 1, 0, 0, 1, 1, 1, 0];
  const skipped = new Set([18, 19, 20, 21, 22]);
  return Array.from({ length: N }, (_, i) => {
    const r = Math.floor(i / 16);
    const k = i % 16;
    const len = 6 + Math.floor(rand(r, 3) * 10);
    const x = 0.04 + depth[r] * 0.07 + Math.min(k, len) * 0.047;
    const c = [LILAC, LEAF, VIOLET][Math.floor(rand(r, 9) * 3)];
    return mark(x, 0.03 + r * 0.04, k > len ? 0.004 : 0.02 + rand(i) * 0.022, 0.014, c, skipped.has(r) ? 0.14 : 0.9);
  });
}
function treeStage() {
  const { root } = parse('async def semantic_search(query, repo_id, top_k=10): return vector.query(repo_id, embedder.embed_query(query), top_k)');
  const { nodes, byId } = layout(root);
  const span = 116;
  const edges = nodes.filter((n) => n.parentId).map((n) => ({ a: byId[n.parentId], b: n }));
  const size = (e) => Math.abs(e.a.x - e.b.x) / span + Math.abs(e.a.y - e.b.y);
  const total = edges.reduce((s, e) => s + size(e), 0);
  const out = [];
  let acc = 0;
  let k = 0;
  for (let i = 0; i < N; i++) {
    const at = ((i + 0.5) / N) * total;
    while (at > acc + size(edges[k])) { acc += size(edges[k]); k++; }
    const { a, b } = edges[k];
    const t = (at - acc) / size(edges[k]);
    const e = t * t * (3 - 2 * t);
    const tip = b.token && t > 0.8;
    const d = tip ? 0.018 : 0.009 + b.h * 0.0014;
    out.push(mark(0.03 + ((a.x + (b.x - a.x) * e) / span) * 0.94, 0.06 + (a.y + (b.y - a.y) * t) * 0.88, d, d, tip ? (b.token.kind === 'punct' ? LILAC : LEAF) : b.h > 2 ? POLLEN : LILAC));
  }
  return out;
}
function chunkStage() {
  return Array.from({ length: N }, (_, i) => {
    const b = Math.floor(i / 96);
    const r = Math.floor((i % 96) / 6);
    const k = i % 6;
    const line = b * 14 + r;
    const shared = (r < 2 && b > 0) || (r > 13 && b < 3);
    const len = 2 + Math.floor(rand(line, 5) * 5);
    return mark(0.02 + b * 0.25 + Math.min(k, len) * 0.034, 0.02 + line * 0.0168, k > len ? 0.003 : 0.029, 0.009, shared ? POLLEN : [LILAC, LEAF, VIOLET, LILAC][b], shared ? 1 : 0.8);
  });
}
function vectorStage() {
  return Array.from({ length: N }, (_, i) => {
    const v = rand(i, 7) * 2 - 1;
    return mark(0.02 + (i % 24) * 0.04, 0.18 + Math.floor(i / 24) * 0.04, 0.034, 0.034, v > 0 ? POLLEN : VIOLET, 0.12 + Math.abs(v) * 0.88);
  });
}
const QUERY = { x: 0.53, y: 0.5 };
function spaceStage() {
  const centres = [[0.22, 0.24], [0.68, 0.36], [0.4, 0.74], [0.82, 0.76], [0.14, 0.6], [0.86, 0.13]];
  const pts = Array.from({ length: N }, (_, i) => {
    const [cx, cy] = centres[i % 6];
    const a = rand(i, 11) * Math.PI * 2;
    const r = Math.sqrt(rand(i, 12)) * 0.14;
    return mark(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0.011, 0.011, LILAC, 0.4);
  });
  const near = pts.map((p, i) => [Math.hypot(p.x - QUERY.x, p.y - QUERY.y), i]).sort((a, b) => a[0] - b[0]).slice(0, 5).map(([, i]) => i);
  near.forEach((i) => { pts[i] = { ...pts[i], w: 0.024, h: 0.024, c: EMBER, a: 1 }; });
  return { pts, near };
}

const CAPTIONS = [
  'A repository as folders and lines. The faint block at the bottom is skipped.',
  'The real syntax tree of semantic_search, parsed on this page.',
  'Four chunks of one file. Yellow lines appear in two of them.',
  'One chunk as 384 values, bright where the value is strong.',
  'A flat sketch of a space with 384 dimensions, and the five nearest chunks.',
];

export default function MorphScene() {
  const still = useReducedMotion();
  const section = useRef(null);
  const canvas = useRef(null);
  const progress = useRef(0);
  const redraw = useRef(() => {});
  const [stage, setStage] = useState(0);
  const { stages, near } = useMemo(() => {
    const s = spaceStage();
    return { stages: [filesStage(), treeStage(), chunkStage(), vectorStage(), s.pts], near: s.near };
  }, []);

  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end end'] });
  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    progress.current = v * (STAGES.length - 1);
    setStage(Math.round(progress.current));
    redraw.current();
  });

  useEffect(() => {
    const el = canvas.current;
    const ctx = el.getContext('2d');
    let size = 0;
    let frame = 0;
    const draw = () => {
      frame = 0;
      ctx.clearRect(0, 0, size, size);
      let p = progress.current;
      if (still) p = Math.round(p);
      const from = Math.min(Math.floor(p), stages.length - 1);
      const to = Math.min(from + 1, stages.length - 1);
      // Hold each arrangement for a while on both sides of its text.
      const part = Math.min(1, Math.max(0, (p - from - 0.22) / 0.56));
      const near01 = from >= stages.length - 1 ? 1 : to === stages.length - 1 ? Math.max(0, (part - 0.8) / 0.2) : 0;
      if (near01 > 0) {
        ctx.globalAlpha = near01;
        ctx.strokeStyle = `rgb(${EMBER})`;
        ctx.lineWidth = 1.5;
        near.forEach((i) => {
          const t = stages[4][i];
          ctx.beginPath();
          ctx.moveTo(QUERY.x * size, QUERY.y * size);
          ctx.lineTo((t.x + t.w / 2) * size, (t.y + t.h / 2) * size);
          ctx.stroke();
        });
      }
      for (let i = 0; i < N; i++) {
        const a = stages[from][i];
        const b = stages[to][i];
        const raw = Math.min(1, Math.max(0, part * 1.6 - rand(i, 2) * 0.6));
        const t = raw * raw * (3 - 2 * raw);
        const mix = (u, v) => u + (v - u) * t;
        const swirl = Math.sin(t * Math.PI) * 0.05 * (rand(i, 4) - 0.5) * 2;
        ctx.globalAlpha = mix(a.a, b.a);
        ctx.fillStyle = `rgb(${a.c.map((v, k) => Math.round(mix(v, b.c[k]))).join(',')})`;
        const ww = mix(a.w, b.w) * size;
        const hh = mix(a.h, b.h) * size;
        ctx.beginPath();
        ctx.roundRect((mix(a.x, b.x) + swirl) * size, (mix(a.y, b.y) - swirl) * size, ww, hh, Math.min(ww, hh) * 0.4);
        ctx.fill();
      }
      if (near01 > 0) {
        ctx.globalAlpha = near01;
        ctx.fillStyle = `rgb(${POLLEN})`;
        ctx.beginPath();
        ctx.arc(QUERY.x * size, QUERY.y * size, 9 * near01, 0, 7);
        ctx.fill();
        ctx.font = '600 14px "Schibsted Grotesk Variable", sans-serif';
        ctx.fillText('your question', QUERY.x * size - 44, QUERY.y * size + 30);
      }
      ctx.globalAlpha = 1;
    };
    redraw.current = () => { if (!frame) frame = requestAnimationFrame(draw); };
    const ro = new ResizeObserver(() => {
      size = el.clientWidth;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      el.width = size * dpr;
      el.height = size * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      redraw.current();
    });
    ro.observe(el);
    return () => { ro.disconnect(); cancelAnimationFrame(frame); };
  }, [stages, near, still]);

  return (
    <div className="morph" ref={section}>
      <div className="morph-stage">
        <figure>
          <canvas ref={canvas} role="img" aria-label={CAPTIONS[stage]} />
          <figcaption>{CAPTIONS[stage]}</figcaption>
        </figure>
      </div>
      <ol className="morph-steps">
        {STAGES.map((s, i) => (
          <li key={s.title} className={i === stage ? 'is-on' : ''}>
            <div>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
