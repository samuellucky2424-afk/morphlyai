FROM ghcr.io/ggml-org/llama.cpp@sha256:6d969c4b6f418743c7bc90f32e9526bc2a7bbf76c8cc68490b9a18d43a14b9e9

ENV LD_LIBRARY_PATH=/app:${LD_LIBRARY_PATH}

RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && python3 -m venv /opt/morphly \
    && /opt/morphly/bin/pip install --no-cache-dir runpod==2.4.1

WORKDIR /opt/worker
RUN /app/llama-server --version
COPY model_manifest.py stage_model.py worker.py research_tool.py code_tool.py ./
ENTRYPOINT ["/opt/morphly/bin/python", "-u", "/opt/worker/worker.py"]
