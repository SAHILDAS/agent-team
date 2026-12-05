# Learning notes

The manual experiment simulated two independent 50 ms operations. A run on the Ryzen laptop took 100.3 ms sequentially and 50.4 ms concurrently. The dependent join became runnable after both results were marked complete. This demonstrates asynchronous overlap for I/O and gives no measurement of CPU model speedup.

The first real-model integration attempt successfully selected the native add tool, then generated a report with an empty citations list despite using source evidence. Deterministic validation withheld finalization. The writer prompt was tightened to name the allowed source IDs and require its citations field. See the evaluation report for the reruns. Direct generation of task IDs and dependencies produced repeated structural errors in the compact local model. Delegating semantic task focus while assigning structural fields in the application reduces the amount of exact symbolic work the model must do.

The sandbox allowed graph definitions and frontend builds, but asyncio worker thread wakeups hung during SQLite initialization. Outside the sandbox, application startup and persistence tests completed normally.

Further study areas include blind quality scoring, larger local models under CPU limits, replay under process crash during provider inference, and concurrent deployment with a dedicated worker queue.
