# AgentTeam project status

5 December 2026. The user approved Phase 0 and authorized proceeding through the remaining phases in one build. The local MVP application, learning materials and packaging are implemented. See [the original plan](PHASE_0_PLAN.md), [run instructions](RUNNING_INSTRUCTIONS.md) and [evaluation report](EVALUATION_REPORT.md).

| Phase | Implementation and evidence | Suggested commit |
|---|---|---|
| 0 | Architecture, environment checks, benchmark and security design in PHASE_0_PLAN.md. | docs: plan AgentTeam architecture |
| 1 | experiments/manual.py and experiments/graph.py show observable action loops, I/O overlap, handoffs and conditional routes. Manual I/O took 100.3 ms sequentially and 50.4 ms concurrently. | feat: add agent orchestration experiments |
| 2 | API, storage, model adapters, roles and tools under agentteam/. Locked Python and Node dependencies. Agent and team CRUD and scoped permission checks tested. | feat: add agent registry and provider adapters |
| 3 | workflow.py implements DAG validation, deterministic scheduling, dynamic supervisor selection, parallel fan-out and join, scoped tasks, and budget checks. Verified overlap and downstream ordering. | feat: orchestrate validated agent task graphs |
| 4 | Durable graph interrupts, approvals, revision, cancellation, terminal errors and checkpoints. Verified restarting an application instance at an approval and resuming the same execution. | feat: persist approval and recovery state |
| 5 | frontend/ includes workspace, live graph, evidence and events, versions, approvals, history, configuration and learning views. Production build and two graph tests passed. Chrome completed the reference journey. | feat: build the execution studio |
| 6 | evaluation/, tests/, CI, Dockerfile, Compose, screenshots, setup docs, concept guides and 66 interview questions. Twelve offline backend tests passed, one separate Ollama integration passed, and 33/33 mock benchmark executions met their fixture criteria. The Compose image built and a temporary container served health and the packaged frontend. | test: benchmark and package AgentTeam |

Providers are scripted mock and opt-in local Ollama. The model under test was qwen3:1.7b. The team includes Planner, Supervisor, Researcher, Analyst, Writer and Reviewer plus deterministic validation. Tools cover document read/search, CSV read/statistics, arithmetic and artifact writing. Modes are Sequential, Parallel, Supervisor and Single.

Design deviations from Phase 0 include a versioned standard-library SQLite schema and checkpoint-backed operational projections instead of SQLAlchemy/Alembic and fully normalized tables. The native UI uses CSS and React state with typed API requests and React Flow. Provider configuration is per execution, and working context and messages are inspectable via contextual task results and event records. The runtime retries failed provider connections once and exposes revision through approval. The local model proposes evidence and report focus while the runtime assigns task IDs, source bindings and dependencies. Recursion applies per graph advance. The application separately enforces task, tool, revision and active-time limits across advances. Task-by-task operator retry, external tracing/providers, semantic memory, MCP and enterprise tenancy are outside the current build. The benchmark uses fixture checks, with a human rubric documented but human scores pending.

The repository includes the application source, dependency locks, evaluation results, and screenshots of the dashboard, app guide, workspace, and execution.

The final paired Ollama benchmark completed with the expected citation in all three modes. The literal evidence phrase check passed in Single and failed in Supervisor and Parallel. The model has demonstrated live orchestration on this case, with broad real-model accuracy and human quality scoring still unverified.

The frontend opens on a dashboard with app principles and recent execution activity. Its separate App guide walks users through a run and opens the prefilled mock example in Parallel mode.
