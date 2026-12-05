# Agentic AI interview questions

## Foundations

1. **What is an AI agent?** A system that observes state, chooses actions toward a goal, receives feedback and decides when to stop.
2. **What is agentic AI?** An application design that delegates some runtime decisions to an AI component within application-defined boundaries.
3. **What bounds autonomy?** Available actions, permissions, goals, safety policies, budgets and termination rules.
4. **What is an observation?** Information available before a decision, such as task state or a tool result.
5. **What is a policy?** A rule for choosing or constraining actions given observations and state.
6. **How does a prompt chain work?** It feeds one model call's output into later calls along a predefined sequence.
7. **When is deterministic routing better?** When eligibility follows explicit rules that need predictable decisions and simple tests.
8. **How does a tool call work?** A model proposes a tool and arguments, the application validates and executes them, then the result becomes an observation.
9. **What is a termination condition?** A stopping rule such as verified completion, exhausted limits, rejection or failure.
10. **What is planning?** Turning an objective into actionable tasks with dependencies, outputs and completion criteria.
11. **What is reflection?** Using feedback about a previous decision or artifact to revise subsequent actions or content.
12. **Why bound reflection?** Repeated revision can cost more without correcting the original error.
13. **What is agent state?** The current information used to make decisions and continue execution.
14. **What is episodic memory?** Records of prior events or experiences, which can inform future decisions subject to access controls.
15. **What is semantic memory?** Knowledge retrieved by meaning, often from embeddings or indexed documents.

## Teams and orchestration

16. **When should a system use multiple agents?** When distinct responsibilities, context, tools or independent checks justify the coordination cost.
17. **Why can multi-agent execution perform worse?** Extra calls, repeated work, correlated mistakes, conflicts and propagated errors can outweigh specialization.
18. **What does a supervisor do?** Tracks progress and proposes assignments, retries, revisions, escalation or completion under runtime rules.
19. **What is a handoff?** A structured transfer of context or responsibility to another role.
20. **How does centralized coordination differ from peer handoff?** A central coordinator owns eligibility and dispatch, while peer handoffs can transfer control between agents.
21. **What is sequential orchestration?** Running one step after the prior step, appropriate for direct dependencies.
22. **What is parallel orchestration?** Executing independent ready tasks concurrently within resource bounds.
23. **What is hierarchical orchestration?** Delegating subgoals to teams with their own coordinators.
24. **How do evaluator-optimizer systems work?** A generator proposes an artifact, an evaluator gives structured feedback, and the workflow accepts, revises or stops.
25. **What makes a DAG useful for planning?** It represents prerequisite relationships and supports cycle detection and topological scheduling.
26. **How do you prevent circular task dependencies?** Validate identifiers and run a topological sort before dispatch.
27. **What is dynamic delegation?** Runtime selection of a capable available agent based on the current validated state.
28. **How do you prevent premature completion?** Check required task results and deliverable conditions with deterministic code before finalization.
29. **What is coordination overhead?** Time, calls, tokens and complexity spent scheduling and sharing state.
30. **What is emergent behavior in a team?** A system-level pattern caused by interactions, such as duplicating tasks or repeatedly reinforcing a claim.

## LangGraph, state and reliability

31. **What does StateGraph represent?** A graph of nodes that read typed state and return updates to its channels.
32. **What are nodes and edges?** Nodes run work, and edges determine where execution moves.
33. **When use a conditional edge?** When the next stage depends on current state, such as a review verdict.
34. **What do START and END do?** Mark entry to and termination of graph execution.
35. **Can the execution graph contain cycles?** Yes. A bounded revision loop is cyclic even when task prerequisites form a DAG.
36. **What is a reducer?** A function that combines updates to a state channel.
37. **What happens if two branches write the same channel?** A reducer handles compatible writes, or execution can fail due to ambiguous concurrent updates.
38. **How do you prevent shared-state races?** Prefer immutable deltas, validate conflicts and route single-writer fields through a join.
39. **What does Send do?** Dispatches work to a graph node with branch-specific state.
40. **Why use stable artifact IDs?** They enable deduplication and let later tasks refer to exact evidence.
41. **How does a checkpointer help?** It persists graph progress and input under a thread ID so execution can continue.
42. **How does LangGraph resume an interrupted run?** Invoke the graph with a resume command for the same thread and validate the resume value.
43. **What can replay after an interrupt?** Code in the interrupting node can restart, so operations before the interrupt must be safe to repeat.
44. **What is idempotency?** A repeat of the same operation preserves the original durable effect.
45. **How do you prevent duplicate effects after a crash?** Use durable operation IDs, transactions and external idempotency keys where the provider supports them.
46. **When should retries stop?** At the attempt/time limit or when the error is permanent or an effect's prior outcome is unknown.
47. **How does cancellation work?** Persist cancellation, prevent new dispatch and allow in-flight work to yield cooperatively or time out.
48. **How do recursion limits help?** They bound graph supersteps, supplementing domain limits for calls, revisions and time.

## Security, evaluation and enterprise design

49. **How can an agent's tool permissions be enforced?** Resolve its identity from trusted state and check role, allowlist, scope, schema, budget and approval at dispatch.
50. **What is MCP?** A protocol for sharing tools and resources with clients through standardized interfaces.
51. **Does a valid tool schema confer permission?** No. Schema validation checks shape, while authorization checks actor, action and resource.
52. **How do you reduce prompt-injection impact?** Keep data and authority distinct, validate decisions and restrict side effects through deterministic policy.
53. **How do you prevent approval reuse?** Bind approval to a proposal version and verify the current pending state transactionally.
54. **How do you protect secrets in agent traces?** Minimize payloads, keep credentials server-side, redact errors and control trace retention and access.
55. **How do you enforce a token budget in parallel?** Reserve expected usage atomically before dispatch, cap generation and reconcile reported usage.
56. **Why can cost ceilings be approximate?** Usage and pricing information can arrive after inference, and providers can account for tokens differently.
57. **How do you evaluate a plan?** Validate its DAG, role fit and criteria, then measure whether tasks cover the original objective.
58. **How do you evaluate routing?** Compare choices to eligible pairs and expected policies, then inspect their contribution to task success.
59. **Does a cited source ID prove a claim?** No. A reviewer must check whether the source actually supports the claim.
60. **How would you compare single-agent and team results?** Use paired objectives, evidence and model settings. Report quality, calls, latency and failure cases.
61. **How would you test whether a reviewer improves results?** Blind-score paired pre- and post-review versions against anchored criteria and report overhead.
62. **How would you debug a failed execution?** Follow the timeline and checkpoint from the last healthy transition to the failed decision, call or policy enforcement.
63. **How would you design distributed execution?** Use leased run claims, isolated workers and durable event/progress persistence, with idempotent operations.
64. **How would you isolate multi-tenant memory?** Resolve tenant identity at the API and propagate it to rows, retrieval filters, object paths and audit events.
65. **How would you design enterprise supervisor control?** Keep identity and authorization deterministic, scope delegated teams, persist operator decisions and enforce budgets at multiple levels.
66. **Why avoid evaluating with one model judge alone?** It can favor position, verbosity or its own style. Include objective checks and human scoring.
