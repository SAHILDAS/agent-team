"""Exercise the configured local model with synthetic inputs."""

import os

import httpx
import pytest
from fastapi.testclient import TestClient
from test_api import poll, start

from agentteam.api import create_app


@pytest.mark.ollama
@pytest.mark.skipif(
    not os.getenv("AGENTTEAM_OLLAMA_MODEL"), reason="Local model opt-in required"
)
def test_local_structured_report_and_tool_call(tmp_path):
    model = os.environ["AGENTTEAM_OLLAMA_MODEL"]
    with httpx.Client(timeout=60, trust_env=False) as client:
        response = client.post(
            "http://127.0.0.1:11434/api/chat",
            json={
                "model": model,
                "stream": False,
                "think": False,
                "messages": [
                    {
                        "role": "user",
                        "content": "Call add_numbers with a=2 and b=3. Use the tool.",
                    }
                ],
                "tools": [
                    {
                        "type": "function",
                        "function": {
                            "name": "add_numbers",
                            "description": "Adds two integers",
                            "parameters": {
                                "type": "object",
                                "properties": {
                                    "a": {"type": "integer"},
                                    "b": {"type": "integer"},
                                },
                                "required": ["a", "b"],
                            },
                        },
                    }
                ],
            },
        )
        response.raise_for_status()
        call = response.json()["message"]["tool_calls"][0]["function"]
        assert call["name"] == "add_numbers"
        assert call["arguments"] == {"a": 2, "b": 3}
    with TestClient(create_app(tmp_path)) as client:
        key = start(client, provider="ollama", mode="single", final_approval=False)
        finished = poll(client, key, "completed", timeout=120)
        assert {"guide", "sales"} <= set(finished["state"]["final"]["citations"])
