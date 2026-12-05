import json
import os

import httpx

from .domain import Plan, Review, Selection


class Mock:
    async def ask(self, schema, instructions, context):
        if schema is Plan:
            tasks = []
            for index, source in enumerate(context["sources"]):
                tasks.append(
                    {
                        "id": f"evidence-{index + 1}",
                        "description": f"Analyze {source['id']}",
                        "role": "analyst" if source["kind"] == "csv" else "researcher",
                        "expected": "Evidence summary",
                        "acceptance": "Reference the supplied source",
                        "source": source["id"],
                    }
                )
            tasks.append(
                {
                    "id": "report",
                    "description": "Compile the report",
                    "role": "writer",
                    "dependencies": [task["id"] for task in tasks],
                    "expected": "Markdown report",
                    "acceptance": "Include objective, findings and references",
                }
            )
            value = {"tasks": tasks}
        elif schema is Selection:
            value = context["eligible"][0] | {
                "summary": "Mock selected the highest-priority eligible pair."
            }
        elif schema is Review:
            value = {
                "verdict": "accept",
                "completeness": 4,
                "evidence": 4,
                "clarity": 4,
                "feedback": "Mock rubric fixture accepted the draft.",
            }
        elif context.get("report"):
            results = context["results"]
            selected = context.get("observations") or results
            citations = sorted(
                {
                    source
                    for result in selected
                    for source in result.get("citations", [])
                }
            )
            sections = "\n\n".join(result["content"] for result in selected)
            value = {
                "content": f"# {context['objective']}\n\n## Findings\n\n{sections or 'No evidence supplied.'}",
                "citations": citations,
            }
        elif context.get("observations"):
            source = context["source"]["id"]
            observation = context["observations"][0]
            if isinstance(observation, dict) and "sum" in observation:
                content = (
                    f"**{observation['column']}** totals {observation['sum']:g} over "
                    f"{observation['count']} rows. The mean is {observation['mean']:g}."
                )
            elif isinstance(observation, dict) and "content" in observation:
                content = observation["content"]
            else:
                content = str(observation)
            value = {"content": f"[{source}] {content[:3000]}", "citations": [source]}
        else:
            source = context["source"]
            tool = {
                "tool": "csv_stats" if source["kind"] == "csv" else "document_read",
                "arguments": {"source": source["id"]},
            }
            if source["kind"] == "csv":
                tool["arguments"]["column"] = source["columns"][-1]
            value = {"content": "Mock evidence request", "tools": [tool]}
        return schema.model_validate(value), {
            "input_tokens": None,
            "output_tokens": None,
            "cost": 0,
        }


class Ollama:
    def __init__(self):
        self.model = os.environ.get("AGENTTEAM_OLLAMA_MODEL", "")

    async def ask(self, schema, instructions, context):
        if not self.model:
            raise ValueError("Ollama requires AGENTTEAM_OLLAMA_MODEL")
        async with httpx.AsyncClient(timeout=45, trust_env=False) as client:
            response = await client.post(
                "http://127.0.0.1:11434/api/chat",
                json={
                    "model": self.model,
                    "stream": False,
                    "think": False,
                    "format": schema.model_json_schema(),
                    "options": {"num_ctx": 4096, "num_predict": 900, "temperature": 0},
                    "messages": [
                        {"role": "system", "content": instructions},
                        {
                            "role": "user",
                            "content": json.dumps(context, ensure_ascii=False),
                        },
                    ],
                },
            )
            response.raise_for_status()
        body = response.json()
        return schema.model_validate_json(body["message"]["content"]), {
            "input_tokens": body.get("prompt_eval_count"),
            "output_tokens": body.get("eval_count"),
            "cost": None,
        }
