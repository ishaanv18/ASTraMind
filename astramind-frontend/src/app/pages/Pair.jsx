import { api } from '../../lib/api';
import { useStore } from '../../lib/store';
import Chat from '../Chat';
import { ToolPage } from '../ui';

function Body() {
  const { repo } = useStore();
  return <Chat
    placeholder="Describe what you want to build or change"
    intro={`Ask for new code, a refactor or a second opinion. Replies are based on the parts of ${repo.name} closest to your message.`}
    ideas={['Suggest one refactor with a clear benefit', 'Write a helper that follows the style used here']}
    send={async (message, conversation_id, onText, signal) => {
      const r = await api.pairChat({ repo_id: repo.id, message, conversation_id }, signal);
      onText(r.reply);
      return r.conversation_id;
    }}
  />;
}
export default function Pair() {
  return <ToolPage slug="pair"><Body /></ToolPage>;
}
