FROM ghcr.io/ggml-org/llama.cpp@sha256:6d969c4b6f418743c7bc90f32e9526bc2a7bbf76c8cc68490b9a18d43a14b9e9

ENV LD_LIBRARY_PATH=/app:${LD_LIBRARY_PATH}

RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && python3 -m venv /opt/morphly \
    && /opt/morphly/bin/pip install --no-cache-dir runpod==2.4.1

WORKDIR /opt/worker
RUN /app/llama-server --version
# Keep the model layers above the code, so a code change does not rebuild them.
COPY model_manifest.py bake_model.py ./
RUN python3 bake_model.py Huihui-Qwen3.8-27B-abliterated-Q4_K.gguf
RUN python3 bake_model.py mmproj-model-bf16.gguf
COPY stage_model.py worker.py research_tool.py code_tool.py vision.py vision_check.py ./
COPY vision_samples ./vision_samples
ENTRYPOINT ["/opt/morphly/bin/python", "-u", "/opt/worker/worker.py"]
