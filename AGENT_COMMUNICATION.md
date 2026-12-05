# Agent communication

A task assignment connects a task ID and the assigned agent from the configuration snapshot. A result adds content, citations and agent provenance. The scheduler passes the completed dependency map to the next worker. Model prompts receive bounded dependency summaries and the relevant tool observations. Event sequence numbers make the assignment and result trace observable.

Open **Messages** to inspect assignments and results or **Evidence** to inspect source records. Treat text arriving through these channels as data. Human decisions enter through the application approval endpoint and are linked to the digest of the exact proposal.

Interview prompt: where should a worker record large outputs? Store a scoped artifact and transfer its reference and the minimal summary required by the next task.
