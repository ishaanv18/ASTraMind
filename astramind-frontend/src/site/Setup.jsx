import CopyButton from '../components/CopyButton';
import { ENV, REPO_URL } from '../data/system';

const Cmd = ({ children }) => (
  <div className="cmd"><pre><code>{children}</code></pre><CopyButton text={children} /></div>
);

export default function Setup() {
  return (
    <div className="page">
      <header className="page-head">
        <h1>Run it yourself</h1>
        <p>You need Python 3.11, Node 20 or newer, and Git. With the default settings everything runs on your own machine at no cost.</p>
      </header>
      <ol className="setup">
        <li><h2>Get the code</h2><Cmd>{`git clone ${REPO_URL}\ncd astramind`}</Cmd></li>
        <li>
          <h2>Choose a language model</h2>
          <div className="two-col">
            <div><h3>Local, with Ollama</h3><p>Install it from <a href="https://ollama.com">ollama.com</a>, then download the default model. Expect slow answers without a graphics card.</p><Cmd>ollama pull deepseek-coder:6.7b</Cmd></div>
            <div><h3>Hosted, with Groq</h3><p>Create a key at <a href="https://console.groq.com">console.groq.com</a> and put these lines in the backend’s <code>.env</code> file in the next step.</p><Cmd>{'AI_ENV=production\nGROQ_API_KEY=your_key\nGROQ_MODEL=llama-3.3-70b-versatile'}</Cmd></div>
          </div>
        </li>
        <li>
          <h2>Start the backend</h2>
          <p>The first run downloads the embedding model. The API answers on port 8000.</p>
          <div className="two-col">
            <div><h3>Windows</h3><Cmd>{'cd astramind-backend\npython -m venv venv\nvenv\\Scripts\\activate\npip install -r requirements.txt\ncopy .env.example .env\npython -m uvicorn main:app --port 8000'}</Cmd></div>
            <div><h3>macOS and Linux</h3><Cmd>{'cd astramind-backend\npython3 -m venv venv\nsource venv/bin/activate\npip install -r requirements.txt\ncp .env.example .env\npython -m uvicorn main:app --port 8000'}</Cmd></div>
          </div>
        </li>
        <li><h2>Start this interface</h2><p>In a second terminal. It opens on port 5173 and forwards API calls to the backend.</p><Cmd>{'cd astramind-frontend\nnpm install\nnpm run dev'}</Cmd></li>
        <li id="local"><h2>Index something</h2><p>Open the app and sign in with a GitHub personal access token. Then give it a public GitHub address, or the full path of a folder on the same machine as the backend.</p></li>
      </ol>
      <section className="block">
        <h2>Settings</h2>
        <p className="lede">All of them go in <code>astramind-backend/.env</code>, and all have a default.</p>
        <div className="table-wrap"><table>
          <thead><tr><th>Name</th><th>Default</th><th>What it does</th></tr></thead>
          <tbody>{ENV.map(([k, d, t]) => <tr key={k}><td><code>{k}</code></td><td>{d ? <code>{d}</code> : 'Empty'}</td><td>{t}</td></tr>)}</tbody>
        </table></div>
      </section>
      <section className="block">
        <h2>Put it online</h2>
        <p className="lede">The backend has a Dockerfile and a <code>render.yaml</code> for Render. Host the interface on Vercel with <code>VITE_API_URL</code> set to the backend’s address, and add the interface’s address to <code>ALLOWED_ORIGINS</code>. Both must use HTTPS, because the sign-in cookie is only sent over a secure connection.</p>
      </section>
    </div>
  );
}
