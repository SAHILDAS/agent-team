import asyncio
import csv
import io
import json
import os
import time
from contextlib import asynccontextmanager
from pathlib import Path
from uuid import uuid4

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import PlainTextResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from langgraph.checkpoint.sqlite.aio import AsyncSqliteSaver
from langgraph.types import Command
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .domain import Agent, Decision, RunInput, Team
from .storage import Store
from .tools import ROLE_TOOLS, SCHEMAS
from .workflow import build_workflow

TERMINAL = {"completed", "failed", "rejected", "cancelled"}
DEFAULT_AGENTS = {
    role: {
        "name": role.title(),
        "role": role,
        "instructions": "",
        "tools": sorted(tools),
    }
    for role, tools in ROLE_TOOLS.items()
}


def graph_config(run):
    return {
        "configurable": {"thread_id": run["id"]},
        "recursion_limit": run["input"]["max_steps"],
    }


def create_app(root=None):
    jobs = {}

    async def run_graph(key, initial=None):
        run = store.run(key)
        if not store.status(key, "running", ("queued", "recovering")):
            return
        cfg = graph_config(run)
        started = time.perf_counter()
        try:
            snapshot = await graph.aget_state(cfg)
            pending = snapshot.interrupts
            with store.db() as conn:
                events = conn.execute(
                    "SELECT body FROM events WHERE run_id=? AND kind='segment'", (key,)
                )
                consumed = sum(json.loads(row[0])["active_seconds"] for row in events)
                if pending:
                    version = pending[0].value["version"]
                    row = conn.execute(
                        "SELECT decision FROM approvals WHERE run_id=? AND version=?",
                        (key, version),
                    ).fetchone()
                    initial = (
                        Command(resume=json.loads(row[0])) if row and row[0] else None
                    )
            if not snapshot.values:
                initial = {"execution": key, "results": {}, "drafts": {}, "revision": 0}
            if not pending or initial is not None:
                async with asyncio.timeout(
                    max(0.001, run["input"]["active_seconds"] - consumed)
                ):
                    async for update in graph.astream(
                        initial, cfg, stream_mode="updates"
                    ):
                        for node in update:
                            if not node.startswith("__"):
                                store.event(key, "node", {"node": node})
                        if store.run(key)["status"] == "cancelled":
                            return
            snapshot = await graph.aget_state(cfg)
            if snapshot.interrupts:
                status = "waiting"
                payload = snapshot.interrupts[0].value
                store.event(
                    key,
                    "approval_requested",
                    {"kind": payload["kind"], "version": payload["version"]},
                )
            elif snapshot.values.get("final"):
                status = "completed"
            elif snapshot.values.get("route") == "rejected":
                status = "rejected"
            else:
                status = "failed"
            if store.status(key, status, ("running",)):
                store.event(key, "status", {"status": status})
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # noqa: BLE001 - persist a terminal state for graph failures
            reason = str(exc) if type(exc) is ValueError else type(exc).__name__
            if store.status(key, "failed", ("running",)):
                store.event(key, "error", {"reason": reason})
        finally:
            store.event(
                key,
                "segment",
                {"active_seconds": round(time.perf_counter() - started, 4)},
            )

    def launch(key):
        existing = jobs.get(key)
        if existing and not existing.done():

            async def after():
                await asyncio.gather(existing, return_exceptions=True)
                await run_graph(key)

            task = asyncio.create_task(after())
        else:
            task = asyncio.create_task(run_graph(key))
        jobs[key] = task

        def cleanup(finished):
            if jobs.get(key) is finished:
                jobs.pop(key, None)

        task.add_done_callback(cleanup)

    @asynccontextmanager
    async def lifespan(_):
        nonlocal store, graph
        store = Store(root or os.environ.get("AGENTTEAM_DATA", "data"))
        async with AsyncSqliteSaver.from_conn_string(
            str(store.root / "checkpoints.sqlite")
        ) as saver:
            graph = build_workflow(store, saver)
            app.state.saver = saver
            with store.db() as conn:
                conn.execute(
                    "UPDATE runs SET status='recovering' WHERE status='running'"
                )
                pending = list(
                    conn.execute(
                        "SELECT id FROM runs WHERE status IN ('queued','recovering')"
                    )
                )
            for row in pending:
                launch(row["id"])
            try:
                yield
            finally:
                pending = list(jobs.values())
                for task in pending:
                    task.cancel()
                await asyncio.gather(*pending, return_exceptions=True)

    store = graph = None
    app = FastAPI(title="AgentTeam", lifespan=lifespan)
    app.add_middleware(
        TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "testserver"]
    )

    @app.middleware("http")
    async def local_requests(request: Request, call_next):
        origin = request.headers.get("origin")
        if request.method not in {"GET", "HEAD", "OPTIONS"} and origin:
            allowed = {f"{request.url.scheme}://{request.headers.get('host')}"}
            if origin not in allowed:
                return PlainTextResponse("Origin denied", status_code=403)
        length = request.headers.get("content-length", "")
        if length.isdecimal() and int(length) > 180000:
            return PlainTextResponse("Request too large", status_code=413)
        return await call_next(request)

    def agents():
        return DEFAULT_AGENTS | store.configs("agents")

    def teams():
        return {
            "default": {"name": "Research & Analysis", "members": list(DEFAULT_AGENTS)}
        } | store.configs("teams")

    def require_run(key):
        run = store.run(key)
        if not run:
            raise HTTPException(404, "Execution not found")
        return run

    @app.get("/api/v1/health")
    def health():
        return {"status": "ok"}

    @app.get("/api/v1/providers")
    def providers():
        return [
            {"id": "mock", "available": True, "model": "scripted fixture"},
            {
                "id": "ollama",
                "available": bool(os.getenv("AGENTTEAM_OLLAMA_MODEL")),
                "model": os.getenv("AGENTTEAM_OLLAMA_MODEL"),
            },
        ]

    @app.get("/api/v1/tools")
    def tools():
        return [
            {
                "id": name,
                "arguments": schema.model_json_schema(),
                "roles": [
                    role for role, allowed in ROLE_TOOLS.items() if name in allowed
                ],
            }
            for name, schema in SCHEMAS.items()
        ]

    @app.get("/api/v1/agents")
    def list_agents():
        return [{"id": key, **agent} for key, agent in agents().items()]

    @app.get("/api/v1/teams")
    def list_teams():
        return [{"id": key, **team} for key, team in teams().items()]

    def save_config(kind, key, value):
        store.save_config(kind, key, value.model_dump())
        return {"id": key, **value.model_dump()}

    def save_agent(key, value):
        if set(value.tools) - ROLE_TOOLS[value.role]:
            raise HTTPException(422, "Tool is outside this role's permissions")
        return save_config("agents", key, value)

    def save_team(key, value):
        members = agents()
        if (
            len(set(value.members)) != len(value.members)
            or set(value.members) - members.keys()
        ):
            raise HTTPException(422, "Choose distinct existing agents")
        if {members[member]["role"] for member in value.members} != ROLE_TOOLS.keys():
            raise HTTPException(422, "A team needs every specialist role")
        return save_config("teams", key, value)

    @app.post("/api/v1/agents", status_code=201)
    def create_agent(value: Agent):
        return save_agent(uuid4().hex, value)

    @app.post("/api/v1/teams", status_code=201)
    def create_team(value: Team):
        return save_team(uuid4().hex, value)

    @app.put("/api/v1/agents/{key}")
    def update_agent(key: str, value: Agent):
        old = store.configs("agents").get(key)
        if not old:
            raise HTTPException(404, "Custom agent not found")
        if old["role"] != value.role and any(
            key in team["members"] for team in teams().values()
        ):
            raise HTTPException(
                409, "Remove the agent from its teams before changing its role"
            )
        return save_agent(key, value)

    @app.put("/api/v1/teams/{key}")
    def update_team(key: str, value: Team):
        if key not in store.configs("teams"):
            raise HTTPException(404, "Custom team not found")
        return save_team(key, value)

    @app.delete("/api/v1/{kind}/{key}", status_code=204)
    def delete_config(kind: str, key: str):
        if kind not in {"agents", "teams"} or key not in store.configs(kind):
            raise HTTPException(404, "Custom configuration not found")
        if kind == "agents" and any(
            key in team["members"] for team in teams().values()
        ):
            raise HTTPException(409, "Agent belongs to a team")
        with store.db() as conn:
            conn.execute("DELETE FROM configs WHERE kind=? AND id=?", (kind, key))

    @app.post("/api/v1/executions", status_code=202)
    async def start(
        value: RunInput,
        idempotency_key: str | None = Header(default=None, max_length=120),
    ):
        if not value.objective.strip() or value.team not in teams():
            raise HTTPException(422, "Provide an objective and existing team")
        if value.provider == "ollama" and not os.getenv("AGENTTEAM_OLLAMA_MODEL"):
            raise HTTPException(422, "Ollama model is not configured")
        if len({source.id for source in value.sources}) != len(value.sources):
            raise HTTPException(422, "Source IDs must be unique")
        for source in value.sources:
            if "\x00" in source.content:
                raise HTTPException(422, "Source contains a null byte")
            if source.kind == "csv":
                try:
                    rows = list(csv.reader(io.StringIO(source.content), strict=True))
                    if (
                        not rows
                        or not rows[0]
                        or not all(rows[0])
                        or len(set(rows[0])) != len(rows[0])
                        or any(len(row) != len(rows[0]) for row in rows)
                    ):
                        raise ValueError
                except (csv.Error, ValueError):
                    raise HTTPException(
                        422, "CSV requires unique headers and rectangular rows"
                    ) from None
        team = teams()[value.team]
        all_agents = agents()
        snapshot = [all_agents[item] | {"id": item} for item in team["members"]]
        key = uuid4().hex
        body = json.dumps(value.model_dump(), sort_keys=True)
        with store.db() as conn:
            conn.execute("BEGIN IMMEDIATE")
            if idempotency_key:
                prior = conn.execute(
                    "SELECT id,input FROM runs WHERE request_key=?", (idempotency_key,)
                ).fetchone()
                if prior:
                    if prior["input"] != body:
                        raise HTTPException(
                            409, "Idempotency key already used with different input"
                        )
                    return {"id": prior["id"]}
            active = conn.execute(
                "SELECT COUNT(*) FROM runs WHERE status IN ('queued','running','recovering')"
            ).fetchone()[0]
            if active >= 3:
                raise HTTPException(429, "Execution capacity reached")
            conn.execute(
                "INSERT INTO runs VALUES(?,?,?,?,?,?)",
                (
                    key,
                    body,
                    json.dumps(snapshot),
                    "queued",
                    time.time(),
                    idempotency_key,
                ),
            )
        launch(key)
        return {"id": key}

    @app.get("/api/v1/executions")
    def history(offset: int = 0, q: str = "", status: str = ""):
        with store.db() as conn:
            rows = conn.execute(
                "SELECT id,status,created,input FROM runs WHERE (?='' OR status=?) "
                "AND instr(lower(json_extract(input,'$.objective')),lower(?))>0 "
                "ORDER BY created DESC LIMIT 50 OFFSET ?",
                (status, status, q, max(0, offset)),
            )
            return [
                {
                    "id": row["id"],
                    "status": row["status"],
                    "created": row["created"],
                    **{
                        k: v
                        for k, v in json.loads(row["input"]).items()
                        if k in {"objective", "provider", "mode", "team"}
                    },
                }
                for row in rows
            ]

    @app.get("/api/v1/executions/{key}")
    async def details(key: str):
        run = require_run(key)
        snapshot = await graph.aget_state(graph_config(run))
        state = snapshot.values
        with store.db() as conn:
            budget = dict(
                conn.execute(
                    "SELECT kind,COUNT(*) FROM operations WHERE run_id=? GROUP BY kind",
                    (key,),
                ).fetchall()
            )
            measured = conn.execute(
                """SELECT SUM(CASE WHEN kind='model' THEN json_extract(body,'$.input_tokens') END),
                          SUM(CASE WHEN kind='model' THEN json_extract(body,'$.output_tokens') END),
                          SUM(CASE WHEN kind='model' THEN json_extract(body,'$.cost') END),
                          SUM(CASE WHEN kind='segment' THEN json_extract(body,'$.active_seconds') END)
                   FROM events WHERE run_id=?""",
                (key,),
            ).fetchone()
        usage = budget | dict(
            zip(("input_tokens", "output_tokens", "cost", "active_seconds"), measured)
        )
        return run | {
            "state": state,
            "approval": snapshot.interrupts[0].value
            if run["status"] == "waiting" and snapshot.interrupts
            else None,
            "usage": usage,
        }

    @app.post("/api/v1/executions/{key}/approval", status_code=202)
    async def decide(key: str, value: Decision):
        run = require_run(key)
        snapshot = await graph.aget_state(graph_config(run))
        pending = (
            snapshot.interrupts[0].value["version"] if snapshot.interrupts else None
        )
        decision = json.dumps(value.model_dump(), sort_keys=True)
        with store.db() as conn:
            conn.execute("BEGIN IMMEDIATE")
            row = conn.execute(
                "SELECT decision FROM approvals WHERE run_id=? AND version=?",
                (key, value.version),
            ).fetchone()
            if row and row[0] == decision:
                return {"id": key}
            if value.version != pending:
                raise HTTPException(409, "Approval is stale or already decided")
            active = conn.execute(
                "SELECT COUNT(*) FROM runs WHERE status IN ('queued','running','recovering')"
            ).fetchone()[0]
            if active >= 3:
                raise HTTPException(429, "Execution capacity reached")
            if (
                not row
                or row[0]
                or not conn.execute(
                    "UPDATE runs SET status='queued' WHERE id=? AND status='waiting'",
                    (key,),
                ).rowcount
            ):
                raise HTTPException(409, "Approval is stale or already decided")
            conn.execute(
                "UPDATE approvals SET decision=? WHERE run_id=? AND version=?",
                (decision, key, value.version),
            )
        store.event(
            key, "approval_decided", {"action": value.action, "version": value.version}
        )
        launch(key)
        return {"id": key}

    @app.post("/api/v1/executions/{key}/cancel")
    def cancel(key: str):
        require_run(key)
        if not store.status(
            key, "cancelled", ("queued", "running", "recovering", "waiting")
        ):
            raise HTTPException(409, "Execution is terminal")
        store.event(key, "status", {"status": "cancelled"})
        return {"id": key, "status": "cancelled"}

    @app.delete("/api/v1/executions/{key}", status_code=204)
    async def delete_run(key: str):
        if require_run(key)["status"] not in TERMINAL or key in jobs:
            raise HTTPException(409, "Execution is still active")
        await app.state.saver.adelete_thread(key)
        with store.db() as conn:
            conn.execute("DELETE FROM runs WHERE id=?", (key,))

    @app.get("/api/v1/executions/{key}/events")
    def events(key: str, after: int = 0):
        require_run(key)
        return store.events(key, after)

    @app.get("/api/v1/executions/{key}/stream")
    async def stream(
        key: str, request: Request, last_event_id: int = Header(default=0)
    ):
        require_run(key)

        async def generate():
            cursor = last_event_id
            while not await request.is_disconnected():
                if not store.run(key):
                    return
                for event in store.events(key, cursor):
                    cursor = event["seq"]
                    yield f"id: {cursor}\ndata: {json.dumps(event)}\n\n"
                await asyncio.sleep(0.4)

        return StreamingResponse(
            generate(),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-cache"},
        )

    @app.get("/api/v1/executions/{key}/export")
    async def export(key: str, format: str = "json"):
        run = require_run(key)
        snapshot = await graph.aget_state(graph_config(run))
        final = snapshot.values.get("final")
        if not final or run["status"] != "completed":
            raise HTTPException(409, "No approved final report")
        if format == "markdown":
            source_list = ", ".join(final["citations"]) or "None"
            markdown = f"Provider: {run['input']['provider']}\n\n{final['content']}\n\n## Sources\n\n{source_list}\n"
            return PlainTextResponse(
                markdown,
                media_type="text/markdown",
                headers={"Content-Disposition": 'attachment; filename="report.md"'},
            )
        return {"execution": key, "provider": run["input"]["provider"], "report": final}

    dist = Path(__file__).resolve().parents[1] / "frontend" / "dist"
    if dist.is_dir():
        app.mount("/", StaticFiles(directory=dist, html=True), name="frontend")
    return app


app = create_app()
