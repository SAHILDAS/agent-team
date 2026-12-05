"""Run paired, versioned objectives using the application's HTTP interface in process."""

import argparse
import json
import platform
import statistics
import tempfile
import time
from pathlib import Path

from fastapi.testclient import TestClient

from agentteam.api import TERMINAL, create_app


def execute(client, case, mode, provider):
    start = time.perf_counter()
    response = client.post(
        "/api/v1/executions",
        json={
            "objective": case["objective"],
            "sources": case["sources"],
            "mode": mode,
            "provider": provider,
            "final_approval": False,
        },
    )
    response.raise_for_status()
    key = response.json()["id"]
    path = f"/api/v1/executions/{key}"
    while time.perf_counter() - start < 190:
        run = client.get(path).json()
        if run["status"] in TERMINAL:
            break
        time.sleep(0.02)
    events = client.get(path + "/events").json()
    content = run["state"].get("final", {})
    valid = set(content.get("citations", ())) == {
        source["id"] for source in case["sources"]
    }
    checks = {
        "completed": run["status"] == "completed",
        "citations": valid,
        "expected_content": case["expected"].casefold()
        in content.get("content", "").casefold(),
    }
    model_calls = [event["body"] for event in events if event["kind"] == "model"]
    return {
        "case": case["id"],
        "mode": mode,
        "checks": checks,
        "pass": all(checks.values()),
        "plan_recorded": bool(run["state"].get("plan")),
        "routing_decisions": sum(event["kind"] == "decision" for event in events),
        "wall_ms": round((time.perf_counter() - start) * 1000, 2),
        "active_ms": round(
            sum(
                event["body"]["active_seconds"] * 1000
                for event in events
                if event["kind"] == "segment"
            ),
            2,
        ),
        "model_calls": len(model_calls),
        "tool_calls": run["usage"].get("tool", 0),
        "input_tokens": sum(event["input_tokens"] for event in model_calls)
        if model_calls
        and all(event["input_tokens"] is not None for event in model_calls)
        else None,
        "errors": [event["body"] for event in events if event["kind"] == "error"],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--provider", choices=["mock", "ollama"], default="mock")
    parser.add_argument("--case", help="Only run this case ID")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    manifest = json.loads(Path(__file__).with_name("cases.json").read_text())
    cases = [
        case for case in manifest["cases"] if not args.case or case["id"] == args.case
    ]
    if not cases:
        parser.error("Unknown case ID")
    modes = ("single", "supervisor", "parallel")
    with (
        tempfile.TemporaryDirectory(prefix="agentteam-eval-") as root,
        TestClient(create_app(root)) as client,
    ):
        provider = next(
            item
            for item in client.get("/api/v1/providers").json()
            if item["id"] == args.provider
        )
        rows = [
            execute(client, case, mode, args.provider)
            for case in cases
            for mode in modes
        ]
    metrics = {}
    for mode in modes:
        batch = [row for row in rows if row["mode"] == mode]
        metrics[mode] = {
            "passed": sum(row["pass"] for row in batch),
            "cases": len(batch),
            "mean_wall_ms": round(statistics.mean(row["wall_ms"] for row in batch), 2),
            "median_wall_ms": round(
                statistics.median(row["wall_ms"] for row in batch), 2
            ),
            "model_calls": sum(row["model_calls"] for row in batch),
            "tool_calls": sum(row["tool_calls"] for row in batch),
        }
    output = json.dumps(
        {
            "dataset": manifest["version"],
            "provider": provider,
            "machine": platform.machine(),
            "metrics": metrics,
            "runs": rows,
        },
        indent=2,
    )
    if args.output:
        args.output.write_text(output + "\n")
        print(json.dumps(metrics, indent=2))
    else:
        print(output)
    return 0 if all(row["pass"] for row in rows) else 1


if __name__ == "__main__":
    raise SystemExit(main())
