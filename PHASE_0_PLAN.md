# AgentTeam · Phase 0 design and implementation plan

Project 09/25 of the 90-Day AI Engineering Challenge. Review date 5 December 2026. The deliverable is a local, single-user portfolio application that turns a research or data-analysis objective into an evidence-backed report and makes the execution inspectable. Three focused days are the target for a vertical slice. Phase approvals and real-model validation can extend elapsed time.

## Environment and proposed stack

| Check | Actual result and implication |
|---|---|
| CPU and storage | x86_64 AMD Ryzen 5 7430U, 12 logical CPUs, 77 GiB disk available. Target CPU execution. |
| Memory | 22 GiB total, 7.1 GiB available at inspection, with 8 GiB swap almost fully occupied. Start local inference with one concurrent model call and measure before raising it. |
| Python | System Python 3.14.4. Use user-local Python 3.12.16 explicitly with a workspace virtual environment. uv is available. |
| Node | Node 24.22.2 and npm 11.19.1 are installed via nvm and absent from the initial shell PATH. Use the existing install for React, TypeScript and Vite. [Vite requirements](https://vite.dev/guide/) |
| PostgreSQL | Client 18.6 is installed. Cluster 18/main reports down and pg_isready got no response. Use project-local SQLite. |
| Docker | CLI 29.10.0 and Compose 5.8.0 are installed. Socket permissions blocked the daemon check. Native setup is the primary local path. |
| Ollama | Client 0.40.15. Local manifests show qwen3:1.7b. The sandbox denied loopback sockets, so server health, model availability in the running service, and inference remain unverified. |
| Workspace | No source, dependency files, or applicable AGENTS.md found. The empty .git directory is present, and git status reports no valid repository. Git 2.53.0 is available. |

Use a modular monolith with FastAPI and Pydantic for API and model-output contracts, SQLAlchemy and Alembic for application storage, HTTPX for Ollama, asyncio for bounded I/O, standard-library CSV tools, pytest and Ruff. Use React, TypeScript, Vite, Tailwind, TanStack Query, React Hook Form with Zod, React Flow and Vitest. SSE fits one-way execution updates, with commands using ordinary REST. Resolve remaining package versions and commit reproducible locks in the phases that introduce them.

Proposed direct pins are LangGraph **1.2.25** and the SQLite checkpointer **3.1.3**, verified against publisher-provided release metadata. Phase 1 verifies installation, API imports and the graph smoke test on Python 3.12. Phase 4 exercises the persistent saver against that lock. [LangGraph release](https://pypi.org/project/langgraph/1.2.25/) · [SQLite checkpointer release](https://pypi.org/project/langgraph-checkpoint-sqlite/3.1.3/)

The provider interface accepts messages, typed response schema or tool definitions, model settings and request limits. It returns validated content or proposed tool calls, usage, timing and classified errors. **Mock** is the deterministic offline default and visibly labeled in all run surfaces, exports and reports. **Ollama** is the proposed real-model adapter, with explicit user opt-in to validate the existing qwen3:1.7b candidate. Check the served model's tool support and advertised context, then test schema adherence, native tool calls, instruction following and practical context size independently. Use bounded prompts with a starting 4K context target and record effective context, truncation, latency and failures. An Ollama manifest cannot establish runtime behavior. The real-model gate requires actual inference using an approved model. [Ollama structured outputs](https://docs.ollama.com/capabilities/structured-outputs) · [Ollama tool calling](https://docs.ollama.com/capabilities/tool-calling) · [Local candidate](https://ollama.com/library/qwen3:1.7b)

## What makes the system agentic

An agent pursues a goal by observing its environment, choosing an action under a policy, acting through an authorized interface, updating state from feedback and deciding whether to continue. In AgentTeam, observations include task status and scoped evidence. Actions include proposing an assignment, requesting a registered tool or returning a result. A policy consists of instructions plus deterministic constraints. Planning selects steps and dependencies. Reflection uses feedback to change a draft or plan. Termination occurs on verified completion, rejection, cancellation, failure or a limit. Autonomy describes how much choice the application delegates at runtime. For example, the Analyst can decide which CSV statistic to request, and the tool executor enforces the allowed dataset and operation.

| Execution style | AgentTeam demonstration |
|---|---|
| Standalone model call | Turn an objective into a single response and record one model call. |
| Prompt chain | Summarize evidence, then draft from the summary using a fixed sequence. |
| Routing and parallel calls | Route a typed request to a handler or concurrently gather two independent findings. Both can be prescribed by code. |
| Single tool-calling agent | One role loops over observation, requested tool action, tool result and stop. This is the comparison baseline. |
| Deterministic AI workflow | Application logic chooses the steps, eligibility and stop conditions. Model calls can occupy fixed steps. Use for predictable policy or costs. |
| Multi-agent workflow | Distinct specialist contexts exchange results through typed handoffs in a fixed sequence or dependency schedule. |
| Dynamic multi-agent system | Planner proposes a DAG and Supervisor chooses among eligible tasks and agents at runtime. Application policy validates those choices. |
| Human-supervised system | The human approves a specific plan or report version, rejects it or sends it back with feedback. |

The default agents cooperate on one objective with centralized coordination. Decentralized agents can pass ownership directly through peer handoffs. Competitive agents can propose rival outputs for evaluation, which adds calls and adjudication. A direct handoff makes the recipient responsible for the next step, whereas a centralized supervisor retains scheduling authority. Interaction can produce emergent behavior such as duplicate investigation or mutually reinforcing unsupported claims. Specialization helps where context, tools, schemas, model choices or quality criteria differ. Teams add latency, tokens, coordination complexity, error propagation, contradictory outputs, merge conflicts and evaluation work. Ordinary validation, arithmetic, scheduling constraints and access control stay in code.

| Pattern | Where it fits | Trade-off |
|---|---|---|
| Sequential | Research findings feed analysis, then writing. | Simple to trace. Each dependency adds latency. |
| Parallel | Two independent evidence tasks feed one analysis task. | Overlaps work when capacity exists. Requires explicit fan-in and conflict handling. |
| Supervisor | Chooses among eligible task-agent pairs or routes a correction. | Adapts to a plan and progress. Adds decisions to validate and audit. |
| Hierarchical | A main supervisor would delegate to research and writing supervisors. | Can localize context in larger teams. Adds propagation and escalation boundaries. Conceptual in this project. |
| Evaluator-optimizer | Writer → Reviewer → revise or validate. | Can improve coverage. Repeated critique can compound errors and cost. Bound revisions. |
| Handoff | Researcher passes a structured evidence result to a dependent Analyst. | Clear ownership and provenance. Requires a small, explicit context contract. |

## Framework comparison

The comparison uses documented APIs and published releases for the alternatives. Only LangGraph is proposed for installation.

| Option | Routing, graph and parallel work | State, approvals and recovery | Tools, providers, observation and tests |
|---|---|---|---|
| Manual Python | Functions, explicit routing and asyncio. Lowest initial abstraction. | Application owns state, persistence, pause and replay. | Any provider adapter. Inject fixture decisions and capture local events. Best for learning the loop and for small fixed workflows. |
| LangGraph 1.2.25 | StateGraph, conditional edges, Send and reducers expose fan-out, fan-in and cycles. | Checkpointer and thread state support interrupts and resume. Application owns approvals and side-effect consistency. | Provider-independent nodes, local streaming and fake nodes or providers in tests. More graph concepts to learn. [Graph API](https://docs.langchain.com/oss/python/langgraph/graph-api) · [Interrupts](https://docs.langchain.com/oss/python/langgraph/interrupts) |
| CrewAI 1.15.50 | Role-oriented Crews and event-driven Flows with routing and asynchronous work. | Typed Flow state, persistence and human-feedback facilities. | Tool and model integrations, events and crew testing. Convenient role abstractions with an extra Crew/Flow boundary to learn. [Release](https://pypi.org/project/crewai/1.15.50/) · [Flows](https://docs.crewai.com/en/concepts/flows) |
| AutoGen AgentChat 0.7.5 and Microsoft Agent Framework 1.26.0 | AgentChat provides team and conversation patterns. Its successor provides agents and explicit workflows. | AgentChat exposes team state save/load. Successor workflow features include checkpointing and human input. | Compare team-level event traces, client substitution and tool adapters. AutoGen is archived. Evaluate the supported successor for new work. [AutoGen status](https://microsoft.github.io/autogen/stable/index.html) · [AgentChat release](https://pypi.org/project/autogen-agentchat/0.7.5/) · [Agent Framework release](https://pypi.org/project/agent-framework/1.26.0/) |
| PydanticAI 2.79.0 | Typed agents and separate Pydantic Graph for explicit routing. Concurrency depends on the orchestration used. | Typed data, deferred tool approvals and durable execution integrations. | Typed tools and outputs, model substitution, test models and OpenTelemetry. Useful when schema guarantees center the design. [Release](https://pypi.org/project/pydantic-ai/2.79.0/) · [Durable execution](https://pydantic.dev/docs/ai/capabilities/durable_execution/overview/) |
| OpenAI Agents SDK 0.26.2 | Runner, handoffs and agents as tools. Application code can compose parallel runs and explicit dependencies. | Sessions for conversation state, serializable RunState for interrupted runs and supported tool approvals. | Function tools, custom model interfaces, tracing and deterministic test helpers. Convenient for agent-centric delegation. [Release](https://pypi.org/project/openai-agents/0.26.2/) · [Agent orchestration concepts](https://openai.github.io/openai-agents-python/agents/) · [Approvals](https://openai.github.io/openai-agents-python/human_in_the_loop/) · [Testing](https://openai.github.io/openai-agents-python/testing/) |

LangGraph gives this project explicit graph and state semantics with supported persistence. LangChain can supply model and messaging components. LangGraph runs arbitrary nodes and the design keeps provider integration behind its own adapter. Graph compilation prepares a runnable. Invocation drives steps and streaming reports their progression. START and END define graph boundaries. A conditional edge selects the next route, Send creates work with branch-specific input, and reducers merge concurrent field updates. Subgraphs can encapsulate graphs with their own state scope. A recursion limit bounds graph supersteps alongside application action counters. Correct outputs, safe tools and replay consistency remain application responsibilities. [Graph API](https://docs.langchain.com/oss/python/langgraph/graph-api) · [Persistence](https://docs.langchain.com/oss/python/langgraph/persistence)

## Graph and state design

```mermaid
flowchart TD
  S([START]) --> P[Planner and plan validation]
  P -->|valid plan| A{Plan approval enabled?}
  A -->|yes| G[Plan interrupt]
  A -->|no| D[Scheduler or Supervisor]
  G -->|approve| D
  G -->|request revision| P
  D -->|eligible work| W[Dispatch one task or an independent batch]
  W --> J[Merge typed task results]
  J --> D
  D -->|required tasks complete| R[Reviewer]
  R -->|revision within budget| X[Writer revision]
  X --> R
  R -->|accept| V[Deterministic final validation]
  V -->|valid| F{Final approval enabled?}
  F -->|yes| H[Final artifact interrupt]
  F -->|no| O[Finalize report]
  H -->|approve exact version| O
  H -->|request revision| X
  O --> E([END])
  P & G & D & W & R & V & H -->|failure, rejection or limit| T[Persist terminal status and partial results]
  T --> E
```

Use graph nodes for planners, decision policy, worker dispatch, review, validation and approval. The runtime graph can cycle through scheduling and revision. Each plan's dependency graph must remain acyclic. Task spec contains ID, description, capability, optional assignment, dependency IDs, expected output, acceptance criteria, priority and status. Validate task count, uniqueness, known dependencies, cycles, expected outputs and available capabilities before scheduling. Ready tasks have successful dependencies. Sequential mode selects one ready task. Parallel mode sends independent ready tasks up to the cap. Supervisor mode asks a model to choose from eligible pairs or applicable actions and lets application rules approve that decision. A scoped writer revision retains the source artifacts and produces a new draft. A change to an approved plan requires a new plan approval when that gate is enabled.

| State fields | Ownership and merge |
|---|---|
| execution_id, objective, configuration snapshot ID, mode | Set once. Store stable identifiers and bounded summaries in checkpoint state. |
| plan version, task specifications, task statuses, assignment decisions | Single writer at the scheduler or join. Branches read their task and dependencies. |
| task results, artifact references, message references, errors | Merge immutable records keyed by semantic operation ID. Identical replay deduplicates, conflicting payloads for one ID raise an error. Stable sort for display. |
| review feedback, approval reference, final artifact reference, terminal reason | Written at their dedicated nodes. Terminal success requires validated completion and applicable approval. |
| budget reference, usage summary, cancellation status | Database ledger and run status are authoritative. Workers reserve through the ledger; graph summaries are for routing and inspection. |

Structured messages record execution, message ID, sender, recipient, type, task, bounded content, artifact references and timestamp. The service sets provenance. Assignment, result, review, and human decision are distinct types. Runtime policy and human decisions originate from trusted application channels. Model and tool outputs remain data. Agents get objective, their instructions, current assignment, dependency outputs, targeted feedback and relevant source references under an input cap. Working memory is keyed by execution and agent. Shared memory consists of validated task summaries and artifact references. Checkpoints provide execution continuity. Long-term episodic memory would preserve past experiences and semantic retrieval would fetch relevant knowledge. Both increase isolation and retention complexity.

## Roles and tool permissions

| Role | Responsibility and allowed tools |
|---|---|
| Planner | Propose task DAG and acceptance criteria. No registry tools. |
| Supervisor | Select eligible task-agent pairs, request review, retry, escalate or propose completion. No registry tools or approval authority. |
| Researcher | Search and read approved local documents by scoped source ID. Return findings with source references. |
| Analyst | Calculator, CSV reader and CSV statistics on scoped datasets. Use typed numeric operations and bounded inputs. |
| Writer | Publish a draft through the versioned report artifact tool. Consume findings and citations through state. |
| Reviewer | Return typed verdict, issues and required revisions. Score completeness, evidence and clarity from 1–5 using documented anchors. No write tool. |
| Validator | Deterministic checks for schema, dependencies, source IDs, calculable claims, budgets and required approvals. |
| Human | Approve, reject or request revision from the application. Decision binds the current plan or artifact version. |

The tool registry stores typed input/output schemas, an enabled flag, resource scope, time and size limits and approval policy. Runtime rechecks execution identity, assigned agent, permissions, arguments, resource authorization, budget and approval. Tool calls are proposals whose outcomes return as structured observations. Limits apply to both specified and model-selected calls. MCP provides a standard way to expose or consume tools and resources. The orchestration graph schedules work, and messages transfer agent context. An optional local MCP adapter would reuse the same policy boundary.

## Persistence, control and budget

Use a project-owned SQLite application database and a separate SQLite file for the supported async LangGraph saver. A configuration snapshot freezes team membership, instructions, model settings, tool permissions, policy and limits. The app schema uses agents, teams, team members, executions, tasks, dependencies, messages, artifacts, sources, tool calls, approval requests, events, usage and evaluation runs/results. Index execution-scoped reads and event sequence. Unique keys prevent duplicate starts, duplicate task operations and duplicate artifact versions. Composite foreign keys constrain references within an execution. Keep bounded artifact content and parent versions in SQLite; store validated uploads under generated names inside project storage and export through the application.

One local worker serializes advances per execution using persisted run claims. Application startup reconciles interrupted work from checkpoint and durable records. A graph thread maps to an internal execution ID, and API access is resolved through application records. Persist each approval request before entering the interrupt node using an idempotent upsert. A transaction checks pending status, expected checkpoint/action digest or artifact version, records the human response and marks the run for resume. Resume via Command(resume=...) on the same thread after rechecking the durable decision. A conflicting duplicate or stale decision returns a conflict. Identical idempotent submissions return the recorded result. Rejection terminates the gated path. Cancellation invalidates pending approvals and prevents new dispatch. Running work may take until timeout to yield.

Checkpoint and application commits are separate. Use stable operation IDs, transactional application writes, durable result reuse and reconciliation on restart. On uncertain provider outcomes, account for the attempt and explicitly classify whether retry is safe. Local durable writes are deduplicated, while provider calls can repeat after an ambiguous failure. Deletion is available for terminal executions and removes application rows, checkpoint thread and private files with a retryable cleanup record.

Starting limits are 10 tasks, 30 graph supersteps, 20 tool attempts, two revisions, two retries per task, two concurrent model calls in mock mode, one for Ollama, and 180 seconds active time. Also cap individual input context, generated output and total reserved tokens. Server limits clamp user settings. Reserve capacity and count attempts atomically before work, including in parallel batches. Reconcile against reported tokens when available and identify estimates explicitly. A monetary limit based on price estimates is best effort. Human waiting time is separate from active time. Cancellation, budget exhaustion, permanent validation errors, transient I/O and required human intervention have different states and retry policies. Preserve partial work and never declare success with required tasks missing.

## API, frontend and security

REST under /api/v1 covers health, model/provider metadata, agents, teams, tools and tool history, executions, tasks, graph, scoped context, messages, artifacts, approval decisions, cancel/resume and eligible retry, history and Markdown/JSON export. Paginate collections and validate state-changing commands and idempotency keys. SSE streams persisted events by execution and monotonic sequence, supports reconnect by cursor and updates the current execution snapshot. Include event type, node, agent, task, tool/model, status, retry, elapsed time and concise summaries, with usage where available. Local tracing is default.

The objective workspace selects team, provider, mode, sources, limits and approval gates. Agent Studio edits role, instructions, capabilities, provider/model and permitted tools. Team Builder edits members and defaults. Execution detail uses a read-only React Flow graph driven by actual task and transition data, a timeline with filters, and inspectors for tasks, tools, messages, scoped working context, artifact versions, review scores and budget. Approval Center previews the exact proposal and captures approve, reject or revision feedback. History filters on team, status and objective. A small Learn view links observable events to concepts and repository guides. Styles prioritize readable status labels, keyboard interaction, accessible forms and responsive layouts. Comparison and evaluation use CLI reports in the MVP.

Bind services to loopback by default and restrict allowed origins and mutation requests. Validate content type, size and content for text, Markdown and CSV uploads. Generate storage names, enforce execution scope, and sanitize Markdown output. Use parameterized queries and avoid exposing secrets, hidden reasoning or full raw provider errors. Keep credentials in backend environment and external transmission opt-in. Restrict provider endpoints to administrator configuration. Prompt injection can still bias summaries, routing proposals and drafts, so state validation, allowlisted resources, provenance, evidence checks and human approval enforce authority. Tool surface is safe local operations. No shell, arbitrary code, SQL, unrestricted network/filesystem or external side effects. Single-user loopback deployment is the security model. A public deployment would need identity, tenant isolation, rate limits and stronger operational controls.

## MVP and phase gates

The integrated MVP includes agent/team CRUD, configurable objectives and sources, DAG validation, sequential and bounded parallel execution, dynamic supervisor mode, bounded review/revision, scoped context and messages, safe tools, artifacts, approval, persistent resume, cancellation, budgets, live execution controls and history, Markdown/JSON exports, CLI comparison and education docs. Two reference journeys exercise local research and synthetic CSV analysis. Optional additions include external providers and tracing, local MCP adapter, semantic retrieval, hierarchy, graphical workflow editing, PDF/DOCX, interactive evaluation dashboards, hosted auth and distributed infrastructure. Enterprise evolution would move run claims to a durable job queue, add isolated workers/inference, enforce tenant identity at storage and tool boundaries, and attach tracing with explicit data policy.

| Phase and target day | Deliverable and acceptance gate |
|---|---|
| 1 · Day 1 | Small manual experiments first, then a LangGraph example. Observe the manual tool loop, fixed chain, sequential work, actual overlap of independent async tasks, typed plans, routing, messages and deterministic state merging. Reject a cyclic plan. Log actual observations. |
| 2 · Day 1 | API, migrations, seed data, registries, provider adapters and artifact storage. Mock starts offline after dependency setup, CRUD round trips, and at least four scoped tools exercise schema and permission checks. Run Ollama capability checks only with approval and execution access. |
| 3 · Day 2 | Integrated orchestration graph. Demonstrate two independent tasks overlapping and correct dependent fan-in, two different eligible runtime routing outcomes, a rejected invalid decision, scope isolation and pre-dispatch budget enforcement. |
| 4 · Day 2 | Versioned review, human approval, persisted replay-safe events and checkpoints, cancellation and recovery. Restart at a paused approval, approve and complete with the same thread. Demonstrate rejection, revision, stale and duplicate responses, cancellation, timeout and replay without duplicate durable writes. |
| 5 · Day 3 | Native frontend for the research and CSV journeys. Browser/UI tests cover configuration, events, graph/task state, evidence, tool calls, artifacts, approvals and error/mock states. Verify exports and reconnect. |
| 6 · Day 3 | Versioned datasets, CLI comparison and evaluation, security cases, CI, Docker/Compose packaging and portfolio documentation. Demonstrate offline reproducibility after install. Record any unverified Docker or real-model steps as blockers. |

Complete the 13 hands-on experiments across phases. Phase 1 covers experiments 1–8. Phases 3–4 cover reflection, approval, restart and budgets (9–12). Phase 6 covers comparison (13). Each phase ends with actual test output and measurements where applicable, implementation and AI concepts, file list, decisions, open issues, PROJECT_STATUS.md update, proposed commit message and explicit approval before the next phase. No implementation starts before Phase 0 approval.

## Evaluation and documentation

Target 25–40 small, versioned cases across seven groups. Research uses roughly five objectives on databases, APIs, models, design and deployment with stable local source IDs. Synthetic CSV covers sales, revenue, support, inventory and performance with known values. Other groups cover valid/invalid plans, seeded draft defects, human approval decisions, provider and recovery faults, and security policy enforcement. Offline fixture tests verify orchestration and policy. Approved real-model evaluation measures behavior separately. Keep a case manifest with input, expected decisions/tool calls, output constraints, version and scoring.

Compare single-agent and supervisor modes on paired objectives, sources, model configuration, tool access, budgets and rubric. Record any unavoidable differences. Score plan validity, dependency order, routing eligibility and correctness, exact expected calculations, tool arguments, reference resolution, task completion, revision improvement, approval and budget compliance, and restart recovery. Human reviewers use anchored completeness, factual support and clarity ratings and assess whether citations support claims. Keep deterministic checks separate from human ratings. Record active, wall and approval-wait durations, per-call timings, call counts, tokens and cost provenance, hardware, date, model/settings, dataset and mode. Report denominators, failures and regressions, including cases where the team is slower or worse. Mock timing measures orchestration overhead on this setup. A reviewer model score is subjective and an optional judge can introduce position, verbosity or self-preference bias.

Portfolio docs include README.md, AGENTIC_AI_FUNDAMENTALS.md, MULTI_AGENT_SYSTEMS.md, ORCHESTRATION_PATTERNS.md, LANGGRAPH_GUIDE.md, AGENT_COMMUNICATION.md, STATE_AND_MEMORY.md, HUMAN_IN_THE_LOOP.md, CHECKPOINTING_AND_RECOVERY.md, AGENT_SECURITY.md, AGENT_EVALUATION.md, LEARNING_NOTES.md, EVALUATION_REPORT.md, INTERVIEW_QUESTIONS.md with at least 60 answered questions, RUNNING_INSTRUCTIONS.md and PROJECT_STATUS.md. Tutorials connect each concept to a runnable example, common pitfalls and interview prompts. Add actual screenshots, tested setup commands, recovery results, benchmarks and limitations as their phases provide evidence.

The supplied attachment ends mid-bullet in Phase 6. This phase plan uses the earlier testing, infrastructure, evaluation and documentation requirements to specify that gate.
