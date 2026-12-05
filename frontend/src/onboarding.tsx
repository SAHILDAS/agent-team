import { ArrowRight, BookOpen, CircleCheck, GitBranch, Play, ShieldCheck, Users } from 'lucide-react'
import type { RunRow } from './model'

type StartActions = { onStart: () => void; onExample: () => void }

const principles = [
  { icon: Users, title: 'Give each agent a role', text: 'A researcher gathers evidence, an analyst works with data, and a writer turns findings into a report. A reviewer checks the draft before final validation.' },
  { icon: GitBranch, title: 'Make the work visible', text: 'The task graph shows what can run together and what must wait. The timeline records assignments, tool calls, and decisions as they happen.' },
  { icon: ShieldCheck, title: 'Keep people in control', text: 'Limit what agents can do, inspect the evidence they used, and pause to approve a plan or report. Ask for a revision when the result needs work.' },
]

export function Dashboard({ runs, onStart, onGuide, onHistory, onApprovals }: {
  runs: RunRow[]; onStart: () => void; onGuide: () => void; onHistory: () => void; onApprovals: () => void
}) {
  const completed = runs.filter(run => run.status === 'completed').length
  const waiting = runs.filter(run => run.status === 'waiting').length

  return <>
    <header className="dashboard-hero">
      <div>
        <h1>Welcome to AgentTeam</h1>
        <p>Give a team of AI agents an objective, follow how they divide the work, and review the evidence behind the final report.</p>
        <div className="actions">
          <button className="primary" onClick={onStart}>Start a run <ArrowRight size={17} /></button>
          <button className="secondary" onClick={onGuide}><BookOpen size={16} /> Read the app guide</button>
        </div>
      </div>
      <div className="dashboard-flow" aria-hidden="true"><GitBranch size={70} strokeWidth={1.3} /></div>
    </header>
    <section className="dashboard-section" aria-labelledby="ideas-title">
      <h2 id="ideas-title">The ideas behind AgentTeam</h2>
      <div className="onboarding-grid">{principles.map(({ icon: Icon, title, text }) => <article className="card idea-card" key={title}>
        <span className="tile"><Icon size={18} /></span><h3>{title}</h3><p>{text}</p>
      </article>)}</div>
    </section>
    <section className="dashboard-section" aria-labelledby="activity-title">
      <h2 id="activity-title">Recent execution activity</h2>
      <div className="onboarding-grid">
        <button className="card dashboard-stat" onClick={onHistory}><span>Recent runs</span><strong>{runs.length}</strong><ArrowRight size={16} /></button>
        <button className="card dashboard-stat" onClick={onHistory}><span>Completed</span><strong>{completed}</strong><CircleCheck size={16} /></button>
        <button className="card dashboard-stat" onClick={onApprovals}><span>Awaiting approval</span><strong>{waiting}</strong><ShieldCheck size={16} /></button>
      </div>
    </section>
  </>
}

const guideSteps = [
  { title: 'Set your objective and evidence', text: 'Open Run workspace and describe the outcome you want. Add TXT, Markdown, or CSV files if the agents need source material. Load example fills in an objective and two synthetic sources.' },
  { title: 'Choose how work runs', text: 'Select a team, provider, and orchestration mode. Enable plan or report approval as needed, then select Start execution. Use Advanced limits to adjust task, token, revision, and time budgets.' },
  { title: 'Inspect the execution', text: 'Select a node in the Task graph to see its assignment and result. Open Timeline for model and tool activity, Messages for handoffs and decisions, and Evidence for the source files.' },
  { title: 'Review an approval', text: 'When the run pauses, open its proposal. Approve the current version, reject it, or request a revision with feedback. You can reopen waiting runs from Approval center.' },
  { title: 'Read and export the report', text: 'Open Artifacts to inspect draft versions and the final report. A completed run offers Markdown and JSON downloads. You can revisit it from Execution history.' },
]

const modes = [
  ['Supervisor', 'An agent chooses the next eligible assignment. Use it to inspect runtime routing decisions.'],
  ['Parallel', 'Independent tasks can run together. Try the example to see the report wait for both evidence tasks.'],
  ['Sequential', 'The scheduler runs one eligible task at a time so you can follow the handoffs in order.'],
  ['Single agent', 'One model writes from prepared evidence. Use this as a baseline for comparing the team modes.'],
]

export function AppGuide({ onStart, onExample, onLearn }: StartActions & { onLearn: () => void }) {
  return <>
    <header className="page-heading">
      <div><h1>App guide</h1><p>Follow an example from the first objective to an approved report.</p></div>
      <button className="primary" onClick={onExample}><Play size={16} /> Open the example</button>
    </header>
    <div className="workspace-grid guide-grid">
      <section className="card guide-steps" aria-labelledby="first-run-title">
        <h2 id="first-run-title">Your first run</h2>
        <p>The example uses the mock provider and synthetic evidence. In Parallel mode, you'll see two evidence tasks feed into a report with quarterly sales of 4,500.</p>
        <ol>{guideSteps.map(step => <li key={step.title}><h3>{step.title}</h3><p>{step.text}</p></li>)}</ol>
        <button className="secondary" onClick={onStart}>Open Run workspace <ArrowRight size={16} /></button>
      </section>
      <div className="right-column guide-side">
        <section className="card guide-reference" aria-labelledby="mode-title">
          <h2 id="mode-title">Pick an orchestration mode</h2>
          <dl>{modes.map(([name, description]) => <div key={name}><dt>{name}</dt><dd>{description}</dd></div>)}</dl>
        </section>
        <section className="card guide-reference" aria-labelledby="provider-title">
          <h2 id="provider-title">Pick a provider</h2>
          <p><strong>Mock</strong> uses scripted decisions and runs offline. <strong>Ollama</strong> uses a real local model when the backend has one configured.</p>
          <button className="secondary" onClick={onLearn}><BookOpen size={16} /> Explore the learning center</button>
        </section>
      </div>
    </div>
  </>
}
