# Morphly Runpod worker

This repository contains the queue-based RunPod Serverless worker for Morphly. It runs the pinned [Huihui Qwen3.8 27B Abliterated GGUF](https://huggingface.co/huihui-ai/Huihui-Qwen3.8-27B-abliterated-GGUF) with llama.cpp. The worker returns final answer text and includes the model repository and pinned revision for verification.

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
