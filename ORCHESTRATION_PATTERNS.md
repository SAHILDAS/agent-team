# Orchestration patterns

In `agentteam/workflow.py`, `schedule` selects one ready task in Sequential and a batch of up to two independent tasks in Parallel. `dispatch` sends separate task input, and the merged result map unlocks dependents. Supervisor mode asks the model to pick from eligible task-agent pairs and rejects ineligible choices.

The writer-reviewer loop is an evaluator-optimizer pattern. Structured feedback can route a draft revision and the application bounds the cycle. A human gate can start a revision too. Structured handoffs occur as a task result becomes dependency context for another agent. The centralized scheduler retains assignment control.

A hierarchical team would delegate coordinated subgraphs to their own supervisors. It can reduce the amount of context sent to a top-level coordinator and adds nested failure and escalation paths. Interview prompt: which parallel tasks can run together? Only tasks with satisfied dependencies and sufficient remaining resources.
