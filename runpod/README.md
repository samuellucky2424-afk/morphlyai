# Morphly Runpod worker

This repository contains the queue-based RunPod Serverless worker for Morphly. It runs the pinned [Huihui Qwen3.8 27B Abliterated GGUF](https://huggingface.co/huihui-ai/Huihui-Qwen3.8-27B-abliterated-GGUF) with llama.cpp. The worker returns final answer text and includes the model repository and pinned revision for verification.

## Research staging smoke test

Use the `codex/research-staging` branch of the private worker repository on a separate queue-based staging endpoint. Its entrypoint accepts only `research_smoke`. The job loads the pinned model once and runs Web Search, Deep Research and Dark Web Research through the regular research handler. Use an already populated model volume and verify the selected rate and GPU before starting a job. For this check, use zero active workers, one maximum flex worker and a short idle timeout.

Set `RESEARCH_SERVICE_ORIGIN` and `RESEARCH_SERVICE_TOKEN` on the staging endpoint. First confirm the standalone service has a ready Ahmia index and can complete authenticated NDJSON research over HTTPS. Keep those credentials in the staging endpoint's environment. Leave the native tool attempt enabled for the first smoke test.

Submit one job with a bounded execution window. Poll the job status or stream until it finishes, and cancel it if the time budget is exceeded.

```json
{
  "input": { "operation": "research_smoke" },
  "policy": { "executionTimeout": 360000, "ttl": 480000 }
}
```

Check that each profile emits `research_stage: completed` with the pinned model revision. Record `research_planner` as `native` or `structured`, look up every numbered answer reference in `research_sources`, and check that the Tor citation is the reviewed public onion. Deep Research should cite at least two sources. Record `load_ms` and each profile's `mode_elapsed_ms` separately, then confirm the staging worker scales back to zero. Leave the production endpoint and routing alone during the smoke test.

## Code mode

Code sends tool calls to the workspace, which runs them in a Vercel Sandbox. The worker never runs a command itself. Set `MORPHLY_TOOL_ORIGIN` to the workspace's exact HTTPS origin, such as `https://ai.morphly.fun`. Code jobs are refused while it is unset.

`MORPHLY_CONTEXT_TOKENS` sets the llama.cpp context for every mode. It defaults to 8,192, and the loop shortens older output to fit. A larger context helps Code with longer files. Try 32,768 on a staging endpoint and check the `gpu_memory_used_mib` log value on each GPU type in the pool before using it in production.

## Model files in the image

The Docker build downloads the pinned model and projector, checks their hashes, and stores them in `/opt/model`. A worker loads them from its own disk, so a cold start skips the copy from the shared volume. If the files are missing, the worker falls back to the staged volume copy. `bake_model.py` runs before the code is copied, so code changes reuse the model layers. Send `{"input":{"operation":"disk_check"}}` to time a read of the model from disk, without the loader, after it is dropped from memory. The result shows the slower wake-up of a worker that slept for hours.

## Images

`vision.py` adds image reading. The pinned `mmproj-model-bf16.gguf` (0.93 GB) is in the image and is passed to llama.cpp at startup. If it cannot be loaded, the worker starts without vision and text requests keep working. Any job can include `images`: one to three inline JPEG or PNG data URLs, which apply to the last user message. Research works on text, so the model first describes the images and that description joins the question. Web addresses and file paths are rejected.

Send `{"input":{"operation":"vision_check"}}` to a staging endpoint to ask about the bundled images in `vision_samples` and record GPU memory. `photo.jpg` is the CC0 coffee photo from scikit-image.

Run `python -m unittest discover -s runpod/tests` from the repository root for the automated checks.

## Preview setup

1. Build the root Dockerfile from the `qwen38-27b` branch. Use one GPU, with 24 GB VRAM as the initial test target, 0 active workers and 1 maximum worker. Start with the existing 15-minute idle window and measure cold and warm response times before changing the production routing. For an isolated smoke test, a shorter idle window lowers the cost of waiting for the worker to shut down.
2. Attach a RunPod Global Volume at `/runpod-volume`. The single Q4_K model file occupies 16.81 GB and is staged under `/runpod-volume/morphly-qwen3.8-27b-q4-k`. Leave the Hugging Face cache setting empty so it does not download other quantizations.
3. Set `MORPHLY_STAGE_MODEL=1` on the staging endpoint and send one authenticated queue job with `{"input":{"operation":"stage_model"}}`. Allow 1,200 seconds for CPU staging or 900 seconds on the GPU endpoint. The worker records the pinned revision after verifying the file size and SHA-256 hash. A retry verifies and reuses an existing complete file.
4. After staging, remove the staging setting from the GPU endpoint. Send the following smoke test and verify that `output.answer` is `42`, `output.model` is `huihui-ai/Huihui-Qwen3.8-27B-abliterated-GGUF`, and `output.revision` matches `model_manifest.py`. Repeat with `deep_reasoning: false` for a warm request and record both timings.

For a disposable test, attach an empty volume instead and send `{"input":{"operation":"demo_check"},"policy":{"executionTimeout":790000,"ttl":830000}}` with the staging setting enabled. This job checks a single arithmetic prompt and removes the files it downloaded before returning.

For CPU staging, build `Dockerfile.staging` on a CPU Serverless endpoint with zero active workers and one maximum worker. Attach the same dedicated Global Volume and enable `MORPHLY_STAGE_MODEL=1` on the CPU endpoint. Run `stage_model` there before sending the generation request to the GPU endpoint. For a disposable test, wait for GPU jobs to finish and then send `{"input":{"operation":"clear_preview_model"}}` to the CPU endpoint.

```json
{
  "input": {
    "messages": [
      {"role": "system", "content": "Give only the answer."},
      {"role": "user", "content": "What is 19 plus 23?"}
    ],
    "deep_reasoning": true
  }
}
```

After the smoke tests, set `MORPHLY_TEXT_PROVIDER=runpod`, `RUNPOD_ENDPOINT_ID` and `RUNPOD_MODEL=huihui-ai/Huihui-Qwen3.8-27B-abliterated-GGUF` in the Morphly server environment. Store the endpoint-scoped `RUNPOD_API_KEY` and the `BRAVE_SEARCH_API_KEY` as server secrets. The model's release date is August 2026. Qwen has not disclosed its training cutoff. Morphly's Web Research uses live Brave results for recent facts.
