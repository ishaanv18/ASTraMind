import { useState } from 'react';
import { api } from '../../lib/api';
import { useStore } from '../../lib/store';
import { useTask } from '../../lib/useTask';
import Chat from '../Chat';
import { CodeArea, Field, Outcome, Prose, Tabs, ToolPage } from '../ui';

function Discuss() {
  const { repo } = useStore();
  return <Chat
    placeholder="Ask about a file, a pattern or a change"
    intro="Talk a review through. Answers cite files and arrive as they are written."
    ideas={['Which part of this codebase would you review first?', 'Where is error handling weakest?']}
    send={async (message, conversation_id, onText, signal) => {
      let id = conversation_id;
      await api.reviewChat({ repo_id: repo.id, message, conversation_id }, (d) => { id = d.conversation_id || id; if (d.content) onText(d.content); }, signal);
      return id;
    }}
  />;
}

export default function Review() {
  const { repo } = useStore();
  const [tab, setTab] = useState('code');
  const [f, setF] = useState({ file_path: '', code: '' });
  const task = useTask((signal) => api.reviewInline({ ...f, repo_id: repo.id }, signal));
  return (
    <ToolPage slug="review">
      <Tabs label="Mode" value={tab} onChange={setTab} options={[['code', 'Review code'], ['chat', 'Discuss']]} />
      {tab === 'chat' ? <Discuss /> : <>
        <form onSubmit={(e) => { e.preventDefault(); task.run(); }}>
          <Field label="File path" hint="The ending tells the reviewer which language it is."><input required value={f.file_path} onChange={(e) => setF({ ...f, file_path: e.target.value })} placeholder="src/orders/create.ts" /></Field>
          <CodeArea label="Code" required value={f.code} onChange={(v) => setF({ ...f, code: v })} rows={14} />
          <button className="btn" disabled={task.loading}>Review</button>
        </form>
        <Outcome task={task} label="Comparing with similar code">{(d) => <><p className="soft">Compared with {d.context_chunks_used} similar chunks from {repo.name}.</p><Prose>{d.review}</Prose></>}</Outcome>
      </>}
    </ToolPage>
  );
}
