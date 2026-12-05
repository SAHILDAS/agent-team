"""Small observable experiments with scripted decisions and no imports from the app."""

import asyncio
import time
from graphlib import TopologicalSorter


async def collect(source):
    await asyncio.sleep(0.05)
    return {"source": source, "value": 3}


async def main():
    state = {"observations": []}
    for action in ("collect", "finish"):
        if action == "finish":
            print("Tool loop completed with", state["observations"])
            break
        state["observations"].append(await collect("local"))
    dependencies = {"left": [], "right": [], "compare": ["left", "right"]}
    scheduler = TopologicalSorter(dependencies)
    scheduler.prepare()
    ready = scheduler.get_ready()
    started = time.perf_counter()
    sequential = [await collect(source) for source in ready]
    sequential_ms = (time.perf_counter() - started) * 1000
    started = time.perf_counter()
    parallel = await asyncio.gather(*(collect(source) for source in ready))
    parallel_ms = (time.perf_counter() - started) * 1000
    assert sequential == parallel
    scheduler.done(*ready)
    assert scheduler.get_ready() == ("compare",)
    messages = [
        {"from": result["source"], "to": "analyst", "type": "result", "content": result}
        for result in parallel
    ]
    print(f"Sequential {sequential_ms:.1f} ms, concurrent {parallel_ms:.1f} ms")
    print("Handoffs:", messages)


if __name__ == "__main__":
    asyncio.run(main())
