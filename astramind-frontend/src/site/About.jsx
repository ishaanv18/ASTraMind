import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useTask } from '../lib/useTask';
import { LESSONS, PEOPLE, ROADMAP } from '../data/system';

function Contact() {
  const [f, setF] = useState({ name: '', email: '', message: '' });
  const send = useTask((body) => api.contact(body));
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  if (send.data) return <p className="sent" role="status">Thank you, {f.name}. {/not configured/.test(send.data.message) ? 'The message was written to the server log, because email is not set up on this backend.' : 'Your message was sent.'}</p>;
  return (
    <form className="contact" onSubmit={(e) => { e.preventDefault(); send.run(f); }}>
      <label>Name<input required value={f.name} onChange={set('name')} autoComplete="name" /></label>
      <label>Email<input required type="email" value={f.email} onChange={set('email')} autoComplete="email" /></label>
      <label className="wide">Message<textarea required rows="5" value={f.message} onChange={set('message')} /></label>
      {send.error && <p className="form-error" role="alert">{send.error.message}</p>}
      <button className="btn" disabled={send.loading}>{send.loading ? 'Sending' : 'Send message'}</button>
    </form>
  );
}

export default function About() {
  return (
    <div className="page">
      <header className="page-head">
        <h1>Code outgrows the people who wrote it</h1>
        <p>Repositories get larger, people leave, and the reasons behind the code leave with them. Search finds words and linters find rule breaks. Neither can tell you how something works. ASTraMind was built to answer that.</p>
      </header>
      <section className="block">
        <h2>Who it is for</h2>
        <ul className="people">{PEOPLE.map(([t, d, slug]) => <li key={t}><Link to={`/app/${slug}`}><h3>{t}</h3><p>{d}</p></Link></li>)}</ul>
      </section>
      <section className="block">
        <h2>Lessons from building it</h2>
        <div className="lessons">{LESSONS.map((l) => <article key={l.title}><h3>{l.title}</h3><p>{l.text}</p><p className="commit">Commit {l.commits}</p></article>)}</div>
      </section>
      <section className="block">
        <h2>What comes next</h2>
        <p className="lede">Planned, not built yet.</p>
        <div className="roadmap">{ROADMAP.map(([t, items]) => <div key={t}><h3>{t}</h3><ul>{items.map((i) => <li key={i}>{i}</li>)}</ul></div>)}</div>
      </section>
      <section className="block" id="contact"><h2>Write to us</h2><Contact /></section>
    </div>
  );
}
