"""Contrast declared graph transitions with the hand-written scheduling experiment."""

from typing import TypedDict

from langgraph.graph import END, START, StateGraph


class State(TypedDict):
    evidence: int
    outcome: str


builder = StateGraph(State)
builder.add_node("observe", lambda state: {"evidence": state["evidence"] + 1})
builder.add_node("complete", lambda state: {"outcome": "enough evidence"})
builder.add_node("escalate", lambda state: {"outcome": "evidence missing"})
builder.add_edge(START, "observe")
builder.add_conditional_edges(
    "observe",
    lambda state: "complete" if state["evidence"] >= 2 else "escalate",
    ["complete", "escalate"],
)
builder.add_edge("complete", END)
builder.add_edge("escalate", END)

if __name__ == "__main__":
    graph = builder.compile()
    for count in (0, 1):
        print(
            list(
                graph.stream({"evidence": count, "outcome": ""}, stream_mode="updates")
            )
        )
