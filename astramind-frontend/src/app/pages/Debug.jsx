import { useState } from 'react';
import { motion } from 'motion/react';
import { api } from '../../lib/api';
import { useStore } from '../../lib/store';
import { useTask } from '../../lib/useTask';
import { CodeArea, Field, Outcome, Panel, Prose, ToolPage } from '../ui';

const AGENTS = [['agent_1_logic', 'Logic'], ['agent_2_runtime', 'Runtime'], ['agent_3_config', 'Configuration']];
const SAMPLE = `Traceback (most recent call last):
  File "app/main.py", line 42, in get_order
    total = order["items"][0]["price"] * order["quantity"]
TypeError: 'NoneType' object is not subscriptable`;

export default function Debug() {
  const { repo } = useStore();
  const [f, setF] = useState({ error_message: '', stack_trace: '', affected_file: '' });
  const verdict = useTask((body, signal) => api.debugSynthesize(body, signal));
  const agents = useTask((signal) => api.debugAnalyze({ ...f, affected_file: f.affected_file || undefined, repo_id: repo?.id || '' }, signal));
  const run = async () => {
    verdict.cancel();
    const r = await agents.run();
    if (r) verdict.run({ error_message: f.error_message, stack_trace: f.stack_trace, agent_1_logic: r.agent_1_logic, agent_2_runtime: r.agent_2_runtime, agent_3_config: r.agent_3_config });
  };
  return (
    <ToolPage slug="debug" repo={false}>
      <form onSubmit={(e) => { e.preventDefault(); run(); }}>
        <Field label="Error message"><input required value={f.error_message} onChange={(e) => setF({ ...f, error_message: e.target.value })} placeholder="TypeError: 'NoneType' object is not subscriptable" /></Field>
        <CodeArea label="Stack trace, if you have one" value={f.stack_trace} rows={8} sample={SAMPLE}
          onChange={(v) => setF({ ...f, stack_trace: v, error_message: f.error_message || v.trim().split('\n').pop().trim() })} />
        <Field label="File, if you know it"><input value={f.affected_file} onChange={(e) => setF({ ...f, affected_file: e.target.value })} placeholder="app/main.py" /></Field>
        <button className="btn" disabled={agents.loading || verdict.loading}>Find the cause</button>
        {repo && <p className="soft">Related code from {repo.name} is included.</p>}
      </form>
      <Outcome task={agents} label="Three agents are reading the error">
        {(d) => <>
          <Panel title="Verdict"><Outcome task={verdict} label="Weighing the three readings">{(v) => <Prose>{v.synthesis}</Prose>}</Outcome></Panel>
          <div className="agents">{AGENTS.map(([k, n], i) => <motion.section key={k} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.12 }}><h2>{n}</h2><Prose>{d[k]}</Prose></motion.section>)}</div>
        </>}
      </Outcome>
    </ToolPage>
  );
}
