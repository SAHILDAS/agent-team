import csv
import io
import math
import operator
import re

from pydantic import Field

from .domain import Strict

ROLE_TOOLS = {
    "planner": set(),
    "supervisor": set(),
    "reviewer": set(),
    "researcher": {"document_read", "document_search"},
    "analyst": {"csv_stats", "csv_read", "calculator"},
    "writer": {"report_write"},
}


class DocumentArgs(Strict):
    source: str


class SearchArgs(DocumentArgs):
    query: str = Field(min_length=1, max_length=150)


class CsvArgs(DocumentArgs):
    column: str


class CalculateArgs(Strict):
    operator: str
    left: float
    right: float


class ReportArgs(Strict):
    markdown: str = Field(min_length=1, max_length=8000)


SCHEMAS = {
    "document_read": DocumentArgs,
    "document_search": SearchArgs,
    "csv_stats": CsvArgs,
    "csv_read": DocumentArgs,
    "calculator": CalculateArgs,
    "report_write": ReportArgs,
}


def run_tool(agent, sources, name, arguments):
    if name not in ROLE_TOOLS[agent["role"]] or name not in agent["tools"]:
        raise ValueError("Tool denied for assigned agent")
    args = SCHEMAS[name].model_validate(arguments)
    if name == "calculator":
        operations = {
            "add": operator.add,
            "subtract": operator.sub,
            "multiply": operator.mul,
            "divide": operator.truediv,
        }
        if args.operator not in operations:
            raise ValueError("Unsupported arithmetic operation")
        try:
            value = operations[args.operator](args.left, args.right)
        except ArithmeticError as exc:
            raise ValueError("Invalid arithmetic") from exc
        if not math.isfinite(value):
            raise ValueError("Nonfinite arithmetic result")
        return {"value": value}
    if name == "report_write":
        return {"markdown": args.markdown}
    if args.source not in sources:
        raise ValueError("Source is outside execution scope")
    source = sources[args.source]
    if name.startswith("document"):
        if source["kind"] != "text":
            raise ValueError("Expected text document")
        content = source["content"]
        if name == "document_search":
            terms = set(re.findall(r"\w+", args.query.lower()))
            content = "\n".join(
                line
                for line in content.splitlines()
                if terms & set(re.findall(r"\w+", line.lower()))
            )
        return {"source": args.source, "content": content[:5000]}
    if source["kind"] != "csv":
        raise ValueError("Expected CSV source")
    rows = list(csv.DictReader(io.StringIO(source["content"]), strict=True))
    if name == "csv_read":
        return {"source": args.source, "rows": rows[:10], "count": len(rows)}
    try:
        values = [float(row[args.column]) for row in rows]
    except (KeyError, TypeError, ValueError) as exc:
        raise ValueError("Expected a numeric CSV column") from exc
    if not values or not all(map(math.isfinite, values)):
        raise ValueError("Expected finite numeric values")
    try:
        total = math.fsum(values)
    except OverflowError as exc:
        raise ValueError("Numeric column overflowed") from exc
    return {
        "source": args.source,
        "column": args.column,
        "count": len(values),
        "sum": total,
        "mean": total / len(values),
        "min": min(values),
        "max": max(values),
    }
