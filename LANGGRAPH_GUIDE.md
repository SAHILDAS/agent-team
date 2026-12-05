# LangGraph guide

A StateGraph has typed channels, executable nodes and directed edges. START introduces input and END terminates graph traversal. Conditional edges choose routes from state. A graph may cycle through review, while a task DAG requires acyclic prerequisites. Compile the graph with a checkpointer to get a runnable.

Run `experiments/graph.py` to see the same graph take two conditional paths. The app compiles in `build_workflow`. Its `dispatch` returns Send objects with per-task inputs. Workers return immutable map updates; the merge reducer rejects inconsistent records. The worker edge rejoins the scheduler after the parallel superstep. The API consumes async graph updates and emits persisted SSE events.

The SQLite saver stores state under a thread identifier. `interrupt` produces a proposal and `Command(resume=...)` restarts the node with a trusted decision. An application recursion limit bounds one advance. A subgraph can encapsulate a set of nodes with its own state contract.

Interview prompt: what happens when parallel branches update the same channel? A reducer must explicitly merge those updates, or the runner can reject simultaneous writes.
