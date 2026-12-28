import { useState } from 'react';

export default function CopyButton({ text, label = 'Copy' }) {
  const [state, setState] = useState('');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState('Copied');
    } catch {
      setState('Copy failed');
    }
    setTimeout(() => setState(''), 1600);
  };
  return <button type="button" className="copy" onClick={copy} aria-live="polite">{state || label}</button>;
}
