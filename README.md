# AgentTeam

AgentTeam turns an objective and local evidence into a report through a team of specialized agents. It is Project 09/25 of the 90-Day AI Engineering Challenge. The workspace shows dependencies, runtime assignments, tool activity, versioned artifacts, and human approval decisions.

**Run locally** with Python 3.12, Node 24, uv and npm.

```bash
uv sync --locked
npm --prefix frontend ci
npm --prefix frontend run build
uv run uvicorn agentteam.api:app --host 127.0.0.1 --port 8000
```

Open http://127.0.0.1:8000, open **App guide**, and choose **Open the example** to start with a prefilled run. The example computes quarterly revenue from synthetic data. Approve the report, open **Artifacts**, and download Markdown or JSON. The default mock provider runs scripted decisions offline after installation. Configure Ollama separately for real generation.

## Architecture

```mermaid
flowchart LR
  UI[React execution studio] -->|REST commands| API[FastAPI]
  API -->|Persisted SSE events| UI
  API --> G[LangGraph worker]
  G --> P[Mock or local Ollama]
  G --> T[Scoped local tools]
  G --> C[(SQLite checkpoints)]
  API --> D[(SQLite application records)]
  G --> D
```

Planner proposes a task DAG, Supervisor schedules eligible work, Researcher and Analyst gather scoped evidence, Writer creates a report, Reviewer proposes quality revisions, and deterministic validation checks deliverable requirements before finalization. An optional plan or final report gate pauses at a LangGraph interrupt. Human revision creates a new version. Sequential and parallel modes use deterministic scheduling. Supervisor mode validates the model's eligible pair selection. Single mode builds a one-agent synthesis baseline with equivalent deterministic evidence preparation where the fixtures allow it.

The [Phase 0 plan](PHASE_0_PLAN.md) covers the execution graph, framework comparison, security design and original scope. [Project status](PROJECT_STATUS.md) records implemented features and deviations. [Run instructions](RUNNING_INSTRUCTIONS.md) include development, CI, Compose, evaluation and troubleshooting commands.

## Screenshots

### Dashboard

![AgentTeam dashboard with an introduction, design principles, and execution activity](docs/screenshots/dashboard.png)

### App guide

![App guide showing first-run instructions and orchestration modes](docs/screenshots/app-guide.png)

### Run workspace

![Run workspace with the prefilled architecture and sales example](docs/screenshots/workspace.png)

### Execution and artifacts

![Completed execution with task graph, usage metrics, and report artifacts](docs/screenshots/execution.png)

## Evaluation and security

See the [evaluation report](EVALUATION_REPORT.md), [learning notes](LEARNING_NOTES.md) and [interview questions](INTERVIEW_QUESTIONS.md). The offline mock benchmark passed 33/33 runs. The final local-model benchmark completed all three modes, with only Single meeting the literal evidence check. Scripted benchmarks measure scheduling and application behavior. Real model tests cover specific observed behaviors and should be interpreted in that scope.

AgentTeam is a local, single-user application. Application data and checkpoints are sensitive local files. Bound input size and budgets, tool permission enforcement, version-specific human decisions and safe text rendering reduce risk. Read the [security guide](AGENT_SECURITY.md) before changing the deployment boundary.
