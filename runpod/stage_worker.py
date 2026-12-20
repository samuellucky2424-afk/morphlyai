import os
from pathlib import Path

import runpod

from model_manifest import DIRECTORY, READY_FILE, SHARDS
import stage_model


def handler(job):
    if os.environ.get("MORPHLY_STAGE_MODEL") != "1":
        return {"error": "Model staging is disabled."}
    mounts = Path("/proc/self/mountinfo").read_text().splitlines()
    if not any(line.split(" ", 5)[4] == str(DIRECTORY.parent) for line in mounts):
        return {"error": "The attached Global Volume is missing."}
    data = job.get("input")
    if data == {"operation": "clear_preview_model"}:
        READY_FILE.unlink(missing_ok=True)
        for filename in SHARDS:
            (DIRECTORY / filename).unlink(missing_ok=True)
        return {"staged_files_removed": True}
    if data != {"operation": "stage_model"}:
        return {"error": "Choose a supported staging operation."}
    try:
        stage_model.main(max_seconds=1120)
    except (OSError, ValueError) as error:
        print(f"Model staging stopped: {type(error).__name__}", flush=True)
        return {"error": "Model staging did not complete. Check the worker log."}
    return {"staged": True}


if __name__ == "__main__":
    runpod.serverless.start({"handler": handler})
