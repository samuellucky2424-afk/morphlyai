"""Staging-only RunPod entrypoint for the three real-model research checks."""
import time

import worker


CASES = (
    ("web", "Search for Python asyncio official documentation. In two short sentences, say what asyncio is for, with a numbered citation."),
    ("deep", "Run two distinct web searches for the Python asyncio official documentation and an independent asyncio tutorial. "
             "In at most four short bullets, compare what the sources say about await and concurrent tasks. Cite at least two sources."),
    ("tor", "Search the public onion index for the Tor Project. Give one short sentence on a privacy feature described there, with a numbered citation."),
)


def handler(job):
    if job.get("input") != {"operation": "research_smoke"}:
        yield {"error": "This staging worker accepts only the research smoke operation."}
        return
    started = time.monotonic()
    try:
        worker.ensure_llama()
    except (OSError, RuntimeError):
        yield {"error": "The staged model did not start."}
        return
    yield {"load_ms": round((time.monotonic() - started) * 1000)}

    for profile, prompt in CASES:
        started = time.monotonic()
        request = {"input": {"research_mode": profile, "deep_reasoning": False, "messages": [
            {"role": "system", "content": "Morphly research request."},
            {"role": "user", "content": prompt},
        ]}}
        for event in worker.handler(request):
            yield {**event, "profile": profile, "mode_elapsed_ms": round((time.monotonic() - started) * 1000)}


if __name__ == "__main__":
    import runpod

    runpod.serverless.start({"handler": handler, "return_aggregate_stream": True})
