import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { useStore } from '../lib/store';
import { useTask } from '../lib/useTask';
import { Growing, Problem, Prose } from './ui';

// send(message, conversationId, onText, signal) resolves to the conversation id.
export default function Chat({ send, placeholder, ideas, intro }) {
  const { repo } = useStore();
  const [conv, setConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [partial, setPartial] = useState('');
  const end = useRef(null);
  const chats = useTask(() => api.conversations(repo.id));
  const loadChats = chats.run;
  const open = useTask((id) => api.conversation(id));
  const remove = useTask((id) => api.deleteConversation(id));
  const refresh = useCallback(() => loadChats(), [loadChats]);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => { if (messages.length) end.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [messages, partial]);

  const task = useTask(async (text, signal) => {
    let reply = '';
    setPartial('');
    const id = await send(text, conv, (t) => { reply += t; setPartial(reply); }, signal);
    setMessages((m) => [...m, { role: 'assistant', content: reply }]);
    setPartial('');
    setConv(id);
    refresh();
    return true;
  });
  const submit = (text) => {
    const t = text.trim();
    if (!t || task.loading) return;
    setMessages((m) => [...m, { role: 'user', content: t }]);
    setDraft('');
    task.run(t).then((ok) => {
      // Put an unanswered message back so it is not lost.
      if (!ok) { setMessages((m) => m.slice(0, -1)); setDraft(t); setPartial(''); }
    });
  };
  const fresh = () => { task.cancel(); setConv(null); setMessages([]); setPartial(''); };
  const load = async (id) => {
    task.cancel();
    const c = await open.run(id);
    if (c) { setConv(id); setMessages(c.messages || []); }
  };

  return (
    <div className="chat">
      <div className="chat-list">
        <button type="button" className="btn btn-quiet btn-small" onClick={fresh}>New chat</button>
        {chats.error && <Problem error={chats.error} />}
        <ul>{(chats.data?.conversations || []).map((c) => <li key={c.id} className={c.id === conv ? 'is-on' : ''}>
          <button type="button" onClick={() => load(c.id)}>{c.title}</button>
          <button type="button" className="x" aria-label={`Delete chat: ${c.title}`} onClick={async () => { if (window.confirm(`Delete “${c.title}”?`) && await remove.run(c.id)) { if (c.id === conv) fresh(); refresh(); } }}>×</button></li>)}</ul>
        {chats.data?.total > 0 && <p className="soft">Review and pair chats are kept in one list.</p>}
      </div>
      <div className="chat-main">
        <div className="chat-log" aria-live="polite">
          {!messages.length && !open.loading && <div className="chat-intro"><p>{intro}</p><div className="ideas">{ideas.map((i) => <button key={i} type="button" onClick={() => submit(i)}>{i}</button>)}</div></div>}
          {open.loading && <Growing label="Opening the chat" />}
          {messages.map((m, i) => <div key={i} className={`msg msg-${m.role}`}>{m.role === 'user' ? <p>{m.content}</p> : <Prose>{m.content}</Prose>}</div>)}
          {partial && <div className="msg msg-assistant"><Prose>{partial}</Prose></div>}
          {task.loading && !partial && <Growing label="Reading related code" slow="A local model can take a few minutes" />}
          {(task.error || open.error || remove.error) && <Problem error={task.error || open.error || remove.error} />}
          <span ref={end} />
        </div>
        <form className="chat-form" onSubmit={(e) => { e.preventDefault(); submit(draft); }}>
          <textarea rows="2" aria-label="Message" value={draft} placeholder={placeholder} onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(draft); } }} />
          <button className="btn" disabled={task.loading || !draft.trim()}>Send</button>
        </form>
      </div>
    </div>
  );
}
