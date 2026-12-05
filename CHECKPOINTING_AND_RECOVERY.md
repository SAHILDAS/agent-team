# Checkpointing and recovery

AgentTeam uses AsyncSqliteSaver with the execution ID as the internal LangGraph thread. The application runs a separate SQLite database for approvals and operation IDs. Restart reconciles queued and running executions. An invocation interrupted for approval resumes from the same thread after the user acts.

A node can replay before its next checkpoint. Stable operation IDs allow it to reuse persisted results. An operation reserved without a recorded outcome is treated as uncertain and fails conservatively. Provider calls and trace events do not have exactly-once guarantees. Rejection and cancellation preserve partial artifacts. Cancellation is cooperative, so a started call can take until its timeout.

The backend integration suite includes closing one application instance at plan approval and completing the same execution from a second instance using the same data directory. It also exercises duplicate and stale decisions, revision, and export gating.

Interview prompt: how do you handle separate checkpoint and application transactions? Make durable writes idempotent and reconcile uncertain outcomes on replay.
