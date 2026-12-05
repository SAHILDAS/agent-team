# Running AgentTeam

## Native setup

Use CPython 3.12 and Node 24. On the inspected laptop, Node is at `~/.nvm/versions/node/v24.22.2/bin` and Python 3.12 is at `~/.local/bin/python3.12`.

```bash
uv sync --locked --python 3.12
npm --prefix frontend ci
npm --prefix frontend run build
uv run uvicorn agentteam.api:app --host 127.0.0.1 --port 8000
```

The API serves the frontend build at http://127.0.0.1:8000 and interactive API docs at http://127.0.0.1:8000/docs. Start one application process per data directory. The app initializes a versioned SQLite schema on startup and the checkpointer manages its own database. The default team and agents are seeded in code. Set `AGENTTEAM_DATA` to an application-owned, writable directory to override the default `data/`.

During UI development run `npm --prefix frontend run dev` with the backend running on port 8000. Vite proxies API requests; the application accepts the matching request origin.

## Local model

Start an existing Ollama service and confirm `ollama list` shows the approved model. The test uses only synthetic fixtures. Opt in to model inference by selecting Ollama when launching a run.

```bash
AGENTTEAM_OLLAMA_MODEL=qwen3:1.7b uv run uvicorn agentteam.api:app --host 127.0.0.1 --port 8000
AGENTTEAM_OLLAMA_MODEL=qwen3:1.7b uv run pytest -m ollama -q
```

## Tests and experiments

```bash
uv run python experiments/manual.py
uv run python experiments/graph.py
uv run ruff check agentteam evaluation experiments tests
uv run pytest -m 'not ollama' -q
npm --prefix frontend test
node tests/browser-smoke.mjs
uv run python -m evaluation.run --output evaluation/mock-results.json
uv run python -m evaluation.run --case mixed-sources
```

The browser smoke test requires Google Chrome and a built frontend. Set `AGENTTEAM_CAPTURE_SCREENSHOTS=1` to refresh the portfolio screenshots.

Use `AGENTTEAM_OLLAMA_MODEL=qwen3:1.7b uv run python -m evaluation.run --provider ollama --case mixed-sources` for a local-model comparison. Choose a case small enough for the configured model budget.

## Docker

```bash
docker compose config --quiet
docker compose up --build
```

The Compose default uses mock mode and retains both databases on a named volume. The host port is loopback only.

## Troubleshooting

- If installation is restricted, populate caches while connected and use locked dependencies. The mock runtime requires no inference service.
- Check the timeline for classified provider errors, exhausted budgets, unsupported tool calls, or invalid structured output.
- If the UI is missing, build the frontend before launching the API. Check the dev proxy port if Vite reports connection failures.
- If an approval conflicts, refresh the run and inspect its current proposal version. An identical submitted decision is idempotent.
- If the process stopped at approval, restart against the same data directory and reopen that execution.
- Keep the application and checkpoint SQLite files together when backing up. Stop the process before copying them.
- If a sandbox hangs on startup, check its thread wakeup and loopback restrictions. Local Chrome verification requires loopback access.
