import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { Activity, ArrowRight, BookOpen, ChevronRight, CircleCheck, CircleDot, Clock3, Download, GitBranch, LayoutDashboard, ListChecks, Network, Plus, ShieldCheck, Terminal, Users, Workflow, Wrench } from 'lucide-react'
import { Background, Controls, Handle, Position, ReactFlow, type NodeProps } from '@xyflow/react'
import { api, executionGraph, type Agent, type Artifact, type Detail, type RunEvent, type RunRow, type Source, type Team, type Tool } from './model'
import { AppGuide, Dashboard } from './onboarding'
import '@xyflow/react/dist/style.css'
import './style.css'

const samples: Source[] = [
  { id: 'architecture', kind: 'text', content: 'Keep dependent data changes in a relational transaction. A modular monolith simplifies local operations and deployment.' },
  { id: 'sales', kind: 'csv', content: 'month,revenue\nJanuary,1200\nFebruary,1500\nMarch,1800' },
]
const navigation = [
  { id: 'Dashboard', icon: LayoutDashboard },
  { id: 'Run workspace', icon: Workflow },
  { id: 'Execution history', icon: Clock3 },
  { id: 'Approval center', icon: ShieldCheck },
  { id: 'Agent studio', icon: Network },
  { id: 'Teams', icon: Users },
  { id: 'Tools', icon: Wrench },
  { id: 'App guide', icon: ListChecks },
  { id: 'Learning center', icon: BookOpen },
] as const
type Page = typeof navigation[number]['id']

function Status({ value }: { value: string }) {
  return <span className={'status ' + value}><CircleDot size={12} />{value === 'waiting' ? 'Awaiting approval' : value}</span>
}

function TaskNode({ data }: NodeProps) {
  return <div className={'task-node ' + data.status}>
    <Handle type="target" position={Position.Left} />
    <small>{String(data.role)}</small><strong>{String(data.label)}</strong>
    <Status value={String(data.status)} />
    <Handle type="source" position={Position.Right} />
  </div>
}
const nodeTypes = { task: TaskNode }

function App() {
  const [page, setPage] = useState<Page>('Dashboard')
  const [example, setExample] = useState(false)
  const [active, setActive] = useState<string | null>(null)
  const [runs, setRuns] = useState<RunRow[]>([])
  const [agents, setAgents] = useState<Agent[]>([])
  const [teams, setTeams] = useState<Team[]>([])
  const [tools, setTools] = useState<Tool[]>([])
  const [error, setError] = useState('')
  const refresh = useCallback(async () => {
    const [recent, agentList, teamList, toolList] = await Promise.all([
      api<RunRow[]>('/executions'), api<Agent[]>('/agents'), api<Team[]>('/teams'), api<Tool[]>('/tools'),
    ])
    setRuns(recent); setAgents(agentList); setTeams(teamList); setTools(toolList)
  }, [])
  useEffect(() => { void refresh().catch(issue => setError(issue.message)) }, [refresh])
  function showRun(id: string) { setActive(id); setPage('Run workspace'); setError('') }
  function navigate(next: Page, withExample = false) {
    setPage(next); setExample(withExample); setActive(null); setError('')
    void refresh().catch(issue => setError(issue.message))
  }
  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><span className="logo"><GitBranch size={23} /></span><div><strong>AgentTeam</strong><small>Orchestration Studio</small></div></div>
      <nav aria-label="Main navigation">{navigation.map(({ id, icon: Icon }) =>
        <button key={id} className={id === page ? 'selected' : ''} aria-current={id === page ? 'page' : undefined} onClick={() => navigate(id)}><Icon size={17} />{id}</button>
      )}</nav>
      <div className="sidebar-bottom"><span className="live-dot" />Local workspace</div>
    </aside>
    <main>
      <div className="topbar"><span>Workspace</span><ChevronRight size={15} /><strong>{page}</strong><span className="top-right"><ShieldCheck size={16} /> Local execution</span></div>
      <div className="content">
        {error && <p className="error" role="alert">{error}</p>}
        {page === 'Dashboard' && <Dashboard runs={runs} onStart={() => navigate('Run workspace')} onGuide={() => navigate('App guide')} onHistory={() => navigate('Execution history')} onApprovals={() => navigate('Approval center')} />}
        {page === 'App guide' && <AppGuide onStart={() => navigate('Run workspace')} onExample={() => navigate('Run workspace', true)} onLearn={() => navigate('Learning center')} />}
        {page === 'Run workspace' && (active
          ? <Execution key={active} id={active} onBack={() => navigate('Run workspace')} onChange={() => void refresh().catch(issue => setError(issue.message))} />
          : <Workspace key={String(example)} teams={teams} runs={runs} onRun={showRun} example={example} />)}
        {page === 'Execution history' && <History runs={runs} onRun={showRun} />}
        {page === 'Approval center' && <><header><h1>Approval center</h1><p>Open a waiting execution to review its current proposal.</p></header>
          <div className="card">{runs.some(run => run.status === 'waiting') ? runs.filter(run => run.status === 'waiting').map(run =>
            <button className="run-link" key={run.id} onClick={() => showRun(run.id)}><span>{run.objective}</span><Status value={run.status} /></button>
          ) : <p className="muted">No pending approvals.</p>}</div></>}
        {page === 'Agent studio' && <Agents agents={agents} tools={tools} refresh={refresh} />}
        {page === 'Teams' && <Teams teams={teams} agents={agents} refresh={refresh} />}
        {page === 'Tools' && <><header><h1>Tool registry</h1><p>Inspect registered actions and their role permissions.</p></header>
          <div className="cards">{tools.map(tool => <article className="card" key={tool.id}><Wrench size={19} /><h3>{tool.id}</h3><p>{tool.roles.join(', ')}</p><details><summary>Argument schema</summary><pre>{JSON.stringify(tool.arguments, null, 2)}</pre></details></article>)}</div></>}
        {page === 'Learning center' && <Learn />}
      </div>
    </main>
  </div>
}

const sampleObjective = 'Summarize the architecture guidance and calculate quarterly sales from the supplied data.'

function Workspace({ teams, runs, onRun, example }: { teams: Team[]; runs: RunRow[]; onRun: (id: string) => void; example: boolean }) {
  const [objective, setObjective] = useState(example ? sampleObjective : '')
  const [sources, setSources] = useState<Source[]>(example ? samples : [])
  const [mode, setMode] = useState(example ? 'parallel' : 'supervisor')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true); setError('')
    const form = new FormData(event.currentTarget)
    try {
      const run = await api<{ id: string }>('/executions', 'POST', {
        objective, sources, mode, team: form.get('team'), provider: form.get('provider'),
        plan_approval: form.has('plan'), final_approval: form.has('final'), max_tools: Number(form.get('max_tools')),
        max_tasks: Number(form.get('max_tasks')), max_steps: Number(form.get('max_steps')),
        max_tokens: Number(form.get('max_tokens')), max_revisions: Number(form.get('max_revisions')),
        active_seconds: Number(form.get('active_seconds')),
      }, crypto.randomUUID())
      onRun(run.id)
    } catch (issue) { setError((issue as Error).message) } finally { setBusy(false) }
  }
  async function addFiles(files: FileList | null) {
    if (!files) return
    setError('')
    const next = [...sources]
    for (const file of files) {
      if (!/\.(csv|md|txt)$/i.test(file.name) || file.size > 16000 || next.length === 8) {
        setError('Use up to eight .txt, .md or .csv files, each at most 16 KB.')
        break
      }
      const id = file.name.replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 32)
      next.push({ id: (id || 'source') + '-' + (next.length + 1),
        kind: /\.csv$/i.test(file.name) ? 'csv' : 'text', content: await file.text() })
    }
    setSources(next)
  }
  return <>
    <header className="page-heading"><div><h1>Run workspace</h1><p>Give your agents an objective and follow the work from plan to report.</p></div>
      <button className="secondary" onClick={() => { setObjective(sampleObjective); setSources(samples) }}><Terminal size={16} /> Load example</button></header>
    <div className="workspace-grid">
      <form className="card form-card" onSubmit={submit}>
        <div className="section-title"><span className="tile"><Workflow size={18} /></span><div><h2>New execution</h2><p>Configure the objective and how the team should execute it.</p></div></div>
        <label>Objective<textarea required maxLength={2000} rows={4} value={objective} onChange={event => setObjective(event.target.value)} placeholder="What should the team investigate, analyze or write?" /></label>
        <div className="form-row"><label>Team<select name="team">{teams.map(team => <option key={team.id} value={team.id}>{team.name}</option>)}</select></label>
          <label>Provider<select name="provider"><option value="mock">Mock · offline fixture</option><option value="ollama">Ollama · configured local model</option></select></label></div>
        <fieldset><legend>Orchestration</legend><div className="choices">{['supervisor', 'parallel', 'sequential', 'single'].map(value =>
          <button type="button" className={mode === value ? 'choice picked' : 'choice'} aria-pressed={mode === value} key={value} onClick={() => setMode(value)}>{value === 'single' ? 'Single agent' : value}</button>
        )}</div></fieldset>
        <label className="upload"><Plus size={17} /> Add evidence <span>TXT, Markdown or CSV</span>
          <input type="file" multiple accept=".txt,.md,.csv" onChange={event => { void addFiles(event.target.files) }} /></label>
        {!!sources.length && <div className="source-list">{sources.map((source, index) => <button type="button" className="chip" key={source.id} onClick={() => setSources(sources.filter((_, idx) => idx !== index))} aria-label={'Remove ' + source.id}>{source.id} ×</button>)}</div>}
        <div className="settings"><label><input name="plan" type="checkbox" /> Approve plan</label>
          <label><input name="final" type="checkbox" defaultChecked /> Approve report</label>
          <label>Tool limit <input name="max_tools" type="number" min={0} max={30} defaultValue={20} /></label></div>
        <details className="advanced"><summary>Advanced limits</summary><div className="form-row">
          <label>Maximum tasks<input name="max_tasks" type="number" min={1} max={10} defaultValue={10} required /></label>
          <label>Graph limit per advance<input name="max_steps" type="number" min={1} max={60} defaultValue={30} required /></label>
          <label>Token reservation<input name="max_tokens" type="number" min={1024} max={32000} defaultValue={16000} required /></label>
          <label>Maximum revisions<input name="max_revisions" type="number" min={0} max={2} defaultValue={2} required /></label>
          <label>Active seconds<input name="active_seconds" type="number" min={1} max={600} defaultValue={180} required /></label>
        </div></details>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy || !objective.trim() || !teams.length}>Start execution <ArrowRight size={17} /></button>
      </form>
      <div className="right-column">
        <div className="card mode-card"><div className="section-title"><span className="tile mint"><GitBranch size={18} /></span><h2>Execution flow</h2></div>
          {['Plan the work', 'Run eligible tasks', 'Review the report', 'Validate and finalize'].map((stage, index) => <div className="pipeline" key={stage}><span>{index + 1}</span>{stage}</div>)}</div>
        <div className="card"><h2>Recent runs</h2>{runs.length ? runs.slice(0, 4).map(run => <button className="run-link" key={run.id} onClick={() => onRun(run.id)}><span>{run.objective}</span><Status value={run.status} /></button>) : <p className="muted">Executions appear here after you start a run.</p>}</div>
      </div>
    </div>
  </>
}

function History({ runs, onRun }: { runs: RunRow[]; onRun: (id: string) => void }) {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const filtered = runs.filter(run => run.objective.toLowerCase().includes(search.toLowerCase()) && (!status || run.status === status))
  return <><header><h1>Execution history</h1><p>Reopen a run to inspect its trace, artifacts and decisions.</p></header>
    <div className="card"><div className="form-row"><label>Search objective<input value={search} onChange={event => setSearch(event.target.value)} /></label>
      <label>Status<select value={status} onChange={event => setStatus(event.target.value)}><option value="">All statuses</option>{[...new Set(runs.map(run => run.status))].map(item => <option key={item}>{item}</option>)}</select></label></div>
      {filtered.length ? filtered.map(run => <button className="run-link" key={run.id} onClick={() => onRun(run.id)}><span>{run.objective}<small>{run.mode} · {run.provider}</small></span><Status value={run.status} /></button>) : <p className="muted">No matching executions.</p>}
    </div></>
}

function Execution({ id, onBack, onChange }: { id: string; onBack: () => void; onChange: () => void }) {
  const [run, setRun] = useState<Detail>()
  const [events, setEvents] = useState<RunEvent[]>([])
  const [tab, setTab] = useState('Timeline')
  const [selected, setSelected] = useState('')
  const [version, setVersion] = useState('')
  const [feedback, setFeedback] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const refresh = useCallback(async () => setRun(await api<Detail>('/executions/' + id)), [id])
  useEffect(() => {
    void refresh().catch(issue => setError(issue.message))
    const source = new EventSource('/api/v1/executions/' + id + '/stream')
    source.onmessage = message => {
      const event = JSON.parse(message.data) as RunEvent
      setEvents(previous => previous.some(item => item.seq === event.seq) ? previous : [...previous, event])
      if (['node', 'status', 'approval_requested', 'segment', 'error'].includes(event.kind)) {
        void refresh().catch(issue => setError(issue.message))
      }
    }
    return () => source.close()
  }, [id, refresh])
  async function action(path: string, body?: unknown, method = 'POST') {
    setBusy(true); setError('')
    try {
      await api('/executions/' + id + path, method, body)
      if (method === 'DELETE') onBack()
      else { await refresh(); onChange() }
    } catch (issue) { setError((issue as Error).message) } finally { setBusy(false) }
  }
  if (!run) return <p role="status">{error || 'Loading execution…'}</p>
  const graph = executionGraph(run.state.plan || [], events, run)
  const draft = run.state.drafts?.[version] || run.state.final || Object.values(run.state.drafts || {}).at(-1)
  const task = run.state.plan?.find(item => item.id === selected)
  const terminal = ['completed', 'failed', 'rejected', 'cancelled'].includes(run.status)
  return <>
    <button className="back" onClick={onBack}>‹ Run workspace</button>
    <header className="page-heading"><div><h1>{run.input.objective}</h1><div className="metadata"><Status value={run.status} /><span className="chip">{run.input.provider === 'mock' ? 'Mock provider' : 'Ollama'}</span><span>{run.input.mode}</span></div></div>
      {terminal ? <button disabled={busy} className="secondary" onClick={() => { if (window.confirm('Delete this execution and its checkpoints?')) void action('', undefined, 'DELETE') }}>Delete run</button>
        : <button disabled={busy} className="secondary" onClick={() => void action('/cancel')}>Cancel run</button>}</header>
    {error && <p className="error" role="alert">{error}</p>}
    {run.approval && <div className="card approval"><div className="section-title"><span className="tile mint"><ShieldCheck size={19} /></span><div><h2>{run.approval.kind === 'plan' ? 'Approve the execution plan' : 'Approve the final report'}</h2><p>Version {run.approval.version.slice(0, 12)}</p></div></div>
      <details><summary>Review proposal</summary><pre>{Array.isArray(run.approval.content) ? JSON.stringify(run.approval.content, null, 2) : run.approval.content.content}</pre></details>
      <label>Feedback<input value={feedback} onChange={event => setFeedback(event.target.value)} placeholder="What should the team change?" /></label>
      <div className="actions">{['approve', 'revise', 'reject'].map(value => <button key={value} disabled={busy} className={value === 'approve' ? 'primary' : 'secondary'} onClick={() => void action('/approval', { version: run.approval!.version, action: value, feedback })}>{value === 'revise' ? 'Request revision' : value}</button>)}</div>
    </div>}
    <div className="workspace-grid execution-grid">
      <section className="card graph-card"><div className="section-title"><span className="tile"><GitBranch size={18} /></span><h2>Task graph</h2></div>
        {graph.nodes.length ? <div className="graph"><ReactFlow nodes={graph.nodes} edges={graph.edges} nodeTypes={nodeTypes} onNodeClick={(_, node) => setSelected(node.id)} nodesDraggable={false} nodesConnectable={false} fitView fitViewOptions={{ maxZoom: 1 }}><Background /><Controls showInteractive={false} /></ReactFlow></div> : <p className="muted">Tasks appear once the planner returns a valid plan.</p>}
        {task && <div className="inspector"><h3>{task.description}</h3><p>{task.role} · {task.expected}</p><p>{task.acceptance}</p>{run.state.results?.[task.id] && <ArtifactView value={run.state.results[task.id]} />}</div>}
      </section>
      <div className="right-column"><div className="card"><div className="section-title"><span className="tile mint"><Activity size={18} /></span><h2>Execution usage</h2></div>
        <div className="metrics"><div><strong>{run.usage.model || 0}</strong><small>Model calls</small></div><div><strong>{run.usage.tool || 0}/{run.input.max_tools}</strong><small>Tool attempts</small></div>
          <div><strong>{events.filter(item => item.kind === 'node').length}</strong><small>Node updates</small></div>
          <div><strong>{run.usage.input_tokens == null ? '—' : run.usage.input_tokens + (run.usage.output_tokens || 0)}</strong><small>Reported tokens</small></div>
          <div><strong>{run.usage.active_seconds == null ? '—' : run.usage.active_seconds.toFixed(2) + ' s'}</strong><small>Active time</small></div>
          <div><strong>{run.usage.cost == null ? '—' : '$' + run.usage.cost.toFixed(2)}</strong><small>Provider cost</small></div>
        </div></div>
        <div className="card"><h2>Team snapshot</h2>{run.snapshot.map(agent => <div className="member" key={agent.id}><Users size={14} />{agent.name}<small>{agent.role}</small></div>)}</div>
      </div>
    </div>
    <section className="card log-card"><div className="tabs" aria-label="Execution inspectors">{['Timeline', 'Messages', 'Artifacts', 'Evidence'].map(name => <button key={name} aria-pressed={tab === name} className={tab === name ? 'current' : ''} onClick={() => setTab(name)}>{name}</button>)}</div>
      {tab === 'Artifacts' ? <>
        {draft ? <><label>Draft version<select value={version} onChange={event => setVersion(event.target.value)}><option value="">Latest</option>{Object.keys(run.state.drafts || {}).map(key => <option key={key} value={key}>{Number(key) + 1}</option>)}</select></label><ArtifactView value={draft} /></> : <p className="muted">No draft yet.</p>}
        {run.state.review && <details><summary>Review result</summary><pre>{JSON.stringify(run.state.review, null, 2)}</pre></details>}
        {run.status === 'completed' && <div className="actions"><a className="secondary" href={'/api/v1/executions/' + id + '/export?format=markdown'}><Download size={16} /> Markdown</a><a className="secondary" download="report.json" href={'/api/v1/executions/' + id + '/export'}><Download size={16} /> JSON</a></div>}
      </> : tab === 'Evidence' ? run.input.sources.map(item => <details key={item.id}><summary>{item.id} · {item.kind}</summary><pre>{item.content}</pre></details>) :
        <div className="timeline">{[...events].reverse().filter(item => tab !== 'Messages' || ['assignment', 'result', 'decision'].includes(item.kind)).map(item =>
          <details key={item.seq}><summary><span>{item.kind.replaceAll('_', ' ')}</span><small>{new Date(item.created * 1000).toLocaleTimeString()}</small></summary><pre>{JSON.stringify(item.body, null, 2)}</pre></details>)}</div>}
    </section>
  </>
}

function ArtifactView({ value }: { value: Artifact }) {
  return <><pre className="artifact">{value.content}</pre><div className="source-list">{value.citations.map(citation => <span className="chip" key={citation}>{citation}</span>)}</div></>
}

function Agents({ agents, tools, refresh }: { agents: Agent[]; tools: Tool[]; refresh: () => Promise<void> }) {
  const [editing, setEditing] = useState<Agent | null>(null)
  const [role, setRole] = useState('researcher')
  const [error, setError] = useState('')
  function edit(agent: Agent | null) { setEditing(agent); setRole(agent?.role || 'researcher'); setError('') }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = new FormData(event.currentTarget)
    try {
      await api('/agents' + (editing ? '/' + editing.id : ''), editing ? 'PUT' : 'POST', {
        name: value.get('name'), role, instructions: value.get('instructions'), tools: value.getAll('tools'),
      })
      edit(null)
      await refresh()
    } catch (issue) { setError((issue as Error).message) }
  }
  return <><header><h1>Agent studio</h1><p>Configure specialist instructions and assign role-scoped tools.</p></header>
    <div className="workspace-grid"><div className="cards">{agents.map(agent => <article key={agent.id} className="card"><Network size={18} /><h3>{agent.name}</h3><p>{agent.role}</p>
      {agent.id !== agent.role && <button className="secondary" onClick={() => edit(agent)}>Edit</button>}</article>)}</div>
      <form className="card form-card" key={editing?.id || 'new'} onSubmit={submit}><h2>{editing ? 'Edit agent' : 'New agent'}</h2>
        <label>Name<input name="name" required maxLength={80} defaultValue={editing?.name} /></label>
        <label>Role<select value={role} onChange={event => setRole(event.target.value)}>{['planner', 'supervisor', 'researcher', 'analyst', 'writer', 'reviewer'].map(item => <option key={item}>{item}</option>)}</select></label>
        <label>Instructions<textarea name="instructions" rows={4} maxLength={3000} defaultValue={editing?.instructions} /></label>
        {tools.filter(tool => tool.roles.includes(role)).map(tool => <label className="check" key={tool.id}><input type="checkbox" name="tools" value={tool.id} defaultChecked={editing?.tools.includes(tool.id)} />{tool.id}</label>)}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary">Save agent</button>
        {editing && <div className="actions"><button type="button" className="secondary" onClick={() => edit(null)}>New agent</button><button type="button" className="secondary" onClick={async () => { try { await api('/agents/' + editing.id, 'DELETE'); edit(null); await refresh() } catch (issue) { setError((issue as Error).message) } }}>Delete</button></div>}
      </form></div></>
}

function Teams({ teams, agents, refresh }: { teams: Team[]; agents: Agent[]; refresh: () => Promise<void> }) {
  const [editing, setEditing] = useState<Team | null>(null)
  const [error, setError] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = new FormData(event.currentTarget)
    try {
      await api('/teams' + (editing ? '/' + editing.id : ''), editing ? 'PUT' : 'POST', {
        name: value.get('name'), members: value.getAll('members'),
      })
      setEditing(null); setError(''); await refresh()
    } catch (issue) { setError((issue as Error).message) }
  }
  return <><header><h1>Teams</h1><p>Assemble a team with members from every specialist role.</p></header>
    <div className="workspace-grid"><div className="cards">{teams.map(team => <article className="card" key={team.id}><Users size={18} /><h3>{team.name}</h3><p>{team.members.length} members</p>
      {team.id !== 'default' && <button className="secondary" onClick={() => setEditing(team)}>Edit</button>}</article>)}</div>
      <form className="card form-card" key={editing?.id || 'new'} onSubmit={submit}><h2>{editing ? 'Edit team' : 'New team'}</h2><label>Name<input name="name" required maxLength={80} defaultValue={editing?.name} /></label>
        {agents.map(agent => <label className="check" key={agent.id}><input name="members" type="checkbox" value={agent.id} defaultChecked={editing ? editing.members.includes(agent.id) : agent.id === agent.role} />{agent.name} · {agent.role}</label>)}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary">Save team</button>
        {editing && <div className="actions"><button type="button" className="secondary" onClick={() => setEditing(null)}>New team</button><button type="button" className="secondary" onClick={async () => { try { await api('/teams/' + editing.id, 'DELETE'); setEditing(null); await refresh() } catch (issue) { setError((issue as Error).message) } }}>Delete</button></div>}
      </form></div></>
}

function Learn() {
  const entries = [
    ['Agent loop', 'An agent observes context, selects an action, receives feedback and decides whether to continue. Inspect tool events to see a request and its result.'],
    ['Task dependencies', 'The scheduler makes tasks eligible once all prerequisites have succeeded. Choose Parallel and try the built-in example, then inspect the fan-in to the writer.'],
    ['Supervisor decisions', 'The Supervisor proposes a task and agent from eligible pairs. Open Messages to see the resulting assignments and decision summaries.'],
    ['Scoped context', 'Workers receive dependency results, their instructions and relevant evidence. Inspect Evidence and compare each task result with the final artifact.'],
    ['Human approval', 'Approval binds a plan or report version to a human decision. Request a revision and look for a new artifact version.'],
    ['Execution budgets', 'The server bounds task count, graph recursion, tools, revisions and active time. Try a zero tool limit and observe the resulting failure.'],
    ['Evaluation', 'Compare the modes with case-level metrics from the evaluation CLI. Scripted mock runs measure orchestration behavior and overhead.'],
  ]
  return <><header><h1>Learning center</h1><p>Explore concepts through an observable execution.</p></header><div className="cards">{entries.map(([title, description]) => <article className="card" key={title}><CircleCheck size={18} /><h3>{title}</h3><p>{description}</p></article>)}</div></>
}

createRoot(document.getElementById('root')!).render(<App />)
