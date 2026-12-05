from graphlib import CycleError, TopologicalSorter
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Agent(Strict):
    name: str = Field(min_length=1, max_length=80)
    role: Literal[
        "planner", "supervisor", "researcher", "analyst", "writer", "reviewer"
    ]
    instructions: str = Field(default="", max_length=3000)
    tools: list[str] = Field(default_factory=list, max_length=8)


class Team(Strict):
    name: str = Field(min_length=1, max_length=80)
    members: list[str] = Field(min_length=1, max_length=20)


class Source(Strict):
    id: str = Field(pattern=r"^[A-Za-z0-9_-]{1,40}$")
    kind: Literal["text", "csv"]
    content: str = Field(min_length=1, max_length=16000)


class RunInput(Strict):
    objective: str = Field(min_length=1, max_length=2000)
    team: str = "default"
    mode: Literal["sequential", "parallel", "supervisor", "single"] = "supervisor"
    provider: Literal["mock", "ollama"] = "mock"
    plan_approval: bool = False
    final_approval: bool = True
    max_tasks: int = Field(10, ge=1, le=10)
    max_steps: int = Field(30, ge=1, le=60)
    max_tools: int = Field(20, ge=0, le=30)
    max_tokens: int = Field(16000, ge=1024, le=32000)
    max_revisions: int = Field(2, ge=0, le=2)
    active_seconds: int = Field(180, ge=1, le=600)
    sources: list[Source] = Field(default_factory=list, max_length=8)


class Task(Strict):
    id: str = Field(pattern=r"^[A-Za-z0-9_-]{1,40}$")
    description: str = Field(min_length=1, max_length=500)
    role: Literal["researcher", "analyst", "writer"]
    dependencies: list[str] = Field(default_factory=list, max_length=10)
    expected: str = Field(min_length=1, max_length=200)
    acceptance: str = Field(min_length=1, max_length=200)
    priority: int = Field(0, ge=0, le=10)
    source: str | None = None


class Plan(Strict):
    tasks: list[Task] = Field(min_length=1, max_length=10)


class TaskFocus(Strict):
    evidence_focus: str = Field(min_length=1, max_length=180)
    report_focus: str = Field(min_length=1, max_length=180)


class Selection(Strict):
    task: str
    agent: str
    summary: str = Field(max_length=240)


class ToolRequest(Strict):
    tool: str
    arguments: dict


class EvidenceAction(Strict):
    tool: Literal["document_read", "document_search", "csv_read", "csv_stats"]
    column: str | None
    query: str | None


class Result(Strict):
    content: str = Field(min_length=1, max_length=8000)
    citations: list[str] = Field(default_factory=list, max_length=8)
    tools: list[ToolRequest] = Field(default_factory=list, max_length=4)


class Review(Strict):
    verdict: Literal["accept", "revise"]
    completeness: int = Field(ge=1, le=5)
    evidence: int = Field(ge=1, le=5)
    clarity: int = Field(ge=1, le=5)
    feedback: str = Field(max_length=1500)


class Decision(Strict):
    version: str
    action: Literal["approve", "reject", "revise"]
    feedback: str = Field("", max_length=1500)


def validate_plan(plan, roles, sources, max_tasks):
    tasks = {task.id: task for task in plan.tasks}
    if len(tasks) != len(plan.tasks) or len(tasks) > max_tasks:
        raise ValueError("Duplicate task IDs or task limit exceeded")
    for task in tasks.values():
        if task.role not in roles or set(task.dependencies) - tasks.keys():
            raise ValueError("Unsupported role or missing dependency")
        if task.source is not None and task.source not in sources:
            raise ValueError("Unknown source")
    try:
        tuple(
            TopologicalSorter(
                {t.id: t.dependencies for t in tasks.values()}
            ).static_order()
        )
    except CycleError as exc:
        raise ValueError("Circular task dependency") from exc
    writers = [task for task in tasks.values() if task.role == "writer"]
    if len(writers) != 1:
        raise ValueError("Plan requires exactly one writer")
    ancestors = set()
    pending = list(writers[0].dependencies)
    while pending:
        dependency = pending.pop()
        if dependency not in ancestors:
            ancestors.add(dependency)
            pending.extend(tasks[dependency].dependencies)
    if ancestors != tasks.keys() - {writers[0].id}:
        raise ValueError("Writer must depend on all findings")


def merge(left, right):
    for key in left.keys() & right.keys():
        if left[key] != right[key]:
            raise ValueError(f"Conflicting result for {key}")
    return left | right
