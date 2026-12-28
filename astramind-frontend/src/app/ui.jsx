import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { motion } from 'motion/react';
import CopyButton from '../components/CopyButton';
import { toolBySlug } from '../data/tools';
import { sourceOnDisk, useStore } from '../lib/store';
import { aiFailure } from '../lib/api';

export function ToolPage({ slug, repo: needsRepo = true, children }) {
  const tool = toolBySlug(slug);
  const { repo, repos, reposError } = useStore();
  let body = children;
  if (needsRepo && !repo) {
    if (reposError) body = <Problem error={reposError} />;
    else if (!repos) body = <Growing label="Loading your repositories" />;
    else body = <Empty title="No repository yet"><p>This tool needs an indexed repository to work with.</p><Link className="btn" to="/app">Index a repository</Link></Empty>;
  }
  return (
    <>
      <header className="tool-head"><h1>{tool.name}</h1><p>{tool.line}</p></header>
      {body}
    </>
  );
}

// Shown when a tool wants files or git history that are missing from the server.
export function SourceNote({ children }) {
  const { repo } = useStore();
  if (!repo || sourceOnDisk(repo)) return null;
  return (
    <div className="note"><p><strong>The files of {repo.name} are not on the server.</strong> {children} To use everything here, index it again.</p></div>
  );
}

export function Field({ label, hint, children, className = '' }) {
  return <label className={`field ${className}`}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

export function CodeArea({ label, value, onChange, rows = 12, sample, sampleLabel = 'Use an example', hint, ...rest }) {
  const id = useId();
  return (
    <div className="field">
      <div className="field-top"><label htmlFor={id}>{label}</label>{sample && <button type="button" className="text-btn" onClick={() => onChange(sample)}>{sampleLabel}</button>}</div>
      <textarea id={id} className="mono" rows={rows} spellCheck="false" value={value} onChange={(e) => onChange(e.target.value)} {...rest} />
      {hint && <small>{hint}</small>}
    </div>
  );
}

export function Tabs({ value, onChange, options, label }) {
  const id = useId();
  return (
    <div className="tabs" role="group" aria-label={label}>
      {options.map(([v, name]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>
          {v === value && <motion.span layoutId={id} className="tab-pill" transition={{ type: 'spring', stiffness: 350, damping: 30 }} />}
          <span>{name}</span>
        </button>
      ))}
    </div>
  );
}

const TWIGS = ['M40 78V44', 'M40 56C40 38 18 44 16 24', 'M40 56C40 38 62 44 64 24', 'M40 44C40 28 32 28 32 10', 'M40 44C40 28 50 28 50 10'];

// Grows on a loop, or follows a real percentage when one is known.
export function TreeProgress({ percent }) {
  return (
    <svg className={`tree-progress${percent == null ? ' is-loop' : ''}`} viewBox="0 0 80 80" aria-hidden="true">
      {TWIGS.map((d, i) => {
        const part = percent == null ? 1 : Math.min(1, Math.max(0, (percent / 100) * TWIGS.length - i));
        const width = 6 - i * 0.7;
        return (
          <g key={d}>
            <path d={d} className="under" strokeWidth={width} />
            <path d={d} pathLength="1" className="over" strokeWidth={width} style={percent == null ? { animationDelay: `${i * 0.18}s` } : { strokeDashoffset: 1 - part }} />
          </g>
        );
      })}
    </svg>
  );
}

export function Growing({ label, slow, onCancel }) {
  const [s, setS] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setS((v) => v + 1), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="growing" role="status">
      <TreeProgress />
      <div><p>{label}</p>{s > 2 && <p className="soft" aria-hidden="true">{s} seconds{slow && s > 8 ? `. ${slow}` : ''}</p>}
        {onCancel && <button type="button" className="text-btn" onClick={onCancel}>Stop waiting</button>}</div>
    </div>
  );
}

export function Problem({ error, retry }) {
  return (
    <div className="problem" role="alert">
      <p>{error?.message || String(error)}</p>
      {retry && <button type="button" className="btn btn-quiet btn-small" onClick={retry}>Try again</button>}
    </div>
  );
}

export const Empty = ({ title, children }) => <div className="empty"><h2>{title}</h2>{children}</div>;

// Runs the loading, error and result states of one task.
export function Outcome({ task, label, slow = 'A local model can take a few minutes', children }) {
  if (task.loading) return <Growing label={label} slow={slow} onCancel={task.cancel} />;
  if (task.error) return <Problem error={task.error} />;
  if (!task.data) return null;
  return <motion.div className="outcome" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>{children(task.data)}</motion.div>;
}

const plugins = { remark: [remarkGfm], rehype: [[rehypeHighlight, { detect: true, ignoreMissing: true }]] };

const textOf = (node) => {
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(textOf).join('');
  return node?.props ? textOf(node.props.children) : '';
};

const components = {
  pre: ({ children }) => <div className="code-block"><CopyButton text={textOf(children)} /><pre>{children}</pre></div>,
  a: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>,
  table: ({ children }) => <div className="table-wrap"><table>{children}</table></div>,
};

export function Prose({ children }) {
  const failed = aiFailure(children);
  if (failed) return <Problem error={{ message: `The language model did not answer. ${failed}` }} />;
  return <div className="prose"><Markdown remarkPlugins={plugins.remark} rehypePlugins={plugins.rehype} components={components}>{children || '_The model returned nothing._'}</Markdown></div>;
}

const fenceFor = (code) => '`'.repeat(Math.max(3, ...(code.match(/`+/g) || []).map((m) => m.length + 1)));
export const Code = ({ children, lang = '' }) => {
  const f = fenceFor(children);
  return <Prose>{`${f}${lang}\n${children}\n${f}`}</Prose>;
};

export const Panel = ({ title, action, children }) => (
  <section className="panel">{(title || action) && <div className="panel-head"><h2>{title}</h2>{action}</div>}{children}</section>
);

export function DownloadButton({ name, text }) {
  const save = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    Object.assign(document.createElement('a'), { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <button type="button" className="copy" onClick={save}>Download</button>;
}

export const LANGUAGES = ['python', 'javascript', 'typescript', 'java', 'go', 'rust', 'php', 'ruby', 'csharp', 'cpp'];
