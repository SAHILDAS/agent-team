# Agentic AI fundamentals

An agent chooses an action based on the state it observes. A model supplies decisions or content, and an execution loop supplies controlled actions, evidence, budgets and feedback. A goal such as “calculate quarterly sales” becomes an observation of available sources, selection of a calculation tool, execution, inspection of the result and a termination decision.

Run `experiments/manual.py` to observe a scripted loop. Then launch a run with a CSV source and follow assignment, model, tool and result events. The mock provider produces deterministic fixture decisions. With Ollama, the model proposes actions through a schema and the application validates them.

A standalone model invocation has a fixed response boundary. A prompt chain feeds one fixed stage into the next. A workflow can route and parallelize using deterministic rules. A tool-calling agent can choose whether and how to act. Multiple specialized contexts exchanging artifacts form a team. The main reason to add autonomy is when the best next step depends on observations or decisions made during execution.

A common mistake is to rely on a system prompt to enforce permission or stop conditions. The runtime must enforce both. Interview prompt: when would a fixed workflow be preferable? Use one when a predictable sequence solves the requirement and clear control matters more than runtime discretion.
