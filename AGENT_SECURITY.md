# Agent security

Model decisions and source content have no authority to change permissions, budgets or approvals. The tool executor checks the snapshotted role and tool allowlist, validates typed arguments and resolves evidence exclusively from the current execution. CSV readers and document tools operate on bounded supplied content. Calculator operations use a fixed map.

The UI renders model output as text, which keeps HTML inert. The backend requires same-origin browser mutations and binds to loopback by default. Ollama is a fixed loopback endpoint. Execution data and checkpoints are local and should be treated as sensitive. SQLite row isolation scopes application data within a run. OS access to those files remains a separate boundary.

Prompt injection can still bias a model's answers. Deterministic control rules constrain actions and source validation catches some invalid outputs; neither establishes factual support for every claim. The default has no arbitrary code, shell, external messaging or network tools.

Interview prompt: can a model grant itself permissions by requesting a new role? Role and permissions are resolved from trusted execution configuration and checked when dispatching the request.
