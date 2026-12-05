# Human in the loop

Enable plan approval before task dispatch or final report approval before export. The approval node interrupts with the persisted proposal digest. The API uses a transaction to record a human response and queue the continuation. On resume the graph checks that the decision matches the durable record.

Approval continues the applicable route. Rejection terminates the gated path. Request revision supplies feedback and makes a versioned proposal. A retry with the same decision is idempotent. An incompatible duplicate returns a conflict.

Try restarting the app while the Approval Center displays a pending proposal. Reopen that run, then approve and export. Interview prompt: how do you bind approval to an artifact? Hash the actionable payload and verify the expected digest at the mutation boundary and again on resume.
