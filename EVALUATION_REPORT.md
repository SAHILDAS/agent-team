# AgentTeam evaluation report

Run on 5 December 2026 on an x86_64 AMD Ryzen 5 7430U laptop using CPython 3.12.16. Dataset 1.0 includes five small research cases, five synthetic CSV cases and one mixed case. Each objective is paired across Single, Supervisor and Parallel using identical source inputs. The CLI requires completion, all expected source IDs and an expected evidence phrase or number. A phrase match is a reproducible proxy for coverage. Factual support, report completeness and clarity require separate human assessment.

## Offline mock benchmark

| Mode | Passed | Mean wall time | Model calls | Tool calls |
|---|---:|---:|---:|---:|
| Single | 11/11 | 70.17 ms | 11 | 23 |
| Supervisor | 11/11 | 256.69 ms | 80 | 23 |
| Parallel | 11/11 | 197.85 ms | 57 | 23 |

The mock provider uses scripted outputs and a small simulated model delay. It reported no tokens and zero provider charges. All three modes met the fixture checks. The team modes used more model calls and time without improving those fixture scores. The parallel integration test also observed two assignments before either result, then confirmed dependent report assignment after evidence was ready. Raw results are in [mock-results.json](evaluation/mock-results.json).

## Real-model checks

The model is the locally installed Ollama `qwen3:1.7b`, Q4_K_M, with 4,096 configured context tokens and a generation cap of 900. Its native calculator tool-call check returned the expected tool name and arguments. Its structured single-agent report integration completed with both expected source IDs after the writer prompt was clarified. That test took 8.92 seconds including setup and tool-call verification.

The initial paired benchmark on the local API architecture case completed in Single mode (6.39 s, 156 reported input tokens). The Supervisor and Parallel modes produced invalid plans (missing a writer and a cycle, respectively). The validator blocked execution before tool dispatch. An explicit plan example and one bounded corrective retry were insufficient. Subsequent attempts failed on source binding or duplicate IDs. The final implementation delegates evidence and report focus to the model and derives IDs, dependencies and source bindings in code. A dedicated evidence-action schema requires local evidence workers to select a tool before they write findings. Evidence attribution records the source actually fetched. It does not independently verify that every statement follows from the source. [Initial raw results](evaluation/ollama-initial-results.json) · [Corrective retry](evaluation/ollama-correction-results.json) · [Strict source binding](evaluation/ollama-binding-results.json) · [Planner focus only](evaluation/ollama-focus-results.json)

### Final paired run

| Mode | Completed with citations | Expected phrase | Wall time | Model calls | Reported input tokens |
|---|---:|---:|---:|---:|---:|
| Single | Yes | Present | 7.09 s | 1 | 156 |
| Supervisor | Yes | Absent | 36.17 s | 7 | 939 |
| Parallel | Yes | Absent | 25.59 s | 5 | 809 |

Both team modes produced a report and the expected source ID. Both failed the literal evidence phrase check, so only Single passed the complete benchmark criteria. The Supervisor made two validated routing decisions. Parallel had one evidence source in this local-model case, so this result does not measure concurrent inference. Human quality scoring is pending. [Final raw results](evaluation/ollama-results.json)

## Reliability and policy

The backend suite verifies plan validation, guarded supervisor selections in normal runs, parallel task overlap, source and permission checks, CRUD and configuration snapshots, versioned approvals, duplicate and stale decisions, human rejection and revision, restart recovery, export gating, origin and host restrictions, cancellation, tooling budgets and untrusted source content remaining data. A frontend graph suite verifies dependency edges and state-derived statuses. The Chrome smoke checks live execution, exact-version approval, the known quarterly total of 4,500, export and history.

The benchmark does not estimate dollar charges for local inference or evaluate private or external providers. Fixture correctness, actual source entailment and model generalization represent different evaluation targets. The seeded single-agent path prepares evidence deterministically. Treat model-call differences as properties of these implementations.
