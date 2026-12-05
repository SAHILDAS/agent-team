# State and memory

Execution state tracks the plan, dispatched batch, results, drafts, and current control route. The application DB owns configurations, operations, approvals and trace. Graph state contains the bounded context used for orchestration. Reducers merge maps and treat matching replays as duplicate values.

An agent works from its own instructions, current task, relevant dependency outputs and observations. This is short-lived working context. Execution persistence is episodic continuity for the run. Semantic memory would add retrieval by meaning across a larger knowledge store and would require explicit access and retention policies.

Trace a writer node back to its ready dependencies. Avoid adding all history to every prompt or allowing cross-run lookup by a model-provided identifier. Interview prompt: how do reducers prevent lost updates? They reconcile parallel deltas according to an explicit merge rule.
