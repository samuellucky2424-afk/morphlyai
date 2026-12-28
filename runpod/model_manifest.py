from pathlib import Path

REPOSITORY = "huihui-ai/Huihui-Qwen3.8-27B-abliterated-GGUF"
REVISION = "c4b90228246aef7ecc6cb2be9d80575a911a0f3a"
DIRECTORY = Path("/runpod-volume/morphly-qwen3.8-27b-q4-k")
# Files built into the image. RunPod copies images to its hosts before a worker is needed.
BAKED_DIRECTORY = Path("/opt/model")
READY_FILE = DIRECTORY / ".verified-revision"

SHARDS = {
    "Huihui-Qwen3.8-27B-abliterated-Q4_K.gguf": (
        16810714400, "6c2c13cef89238c3604d756b07b3ef5fafebbd61095feb8553ff449c95e4c1c6"
    ),
}

PROJECTOR = (
    "mmproj-model-bf16.gguf", 931145888, "c9a09064683620bea3d3bfed5d4462e1a97a7d2fff7e5045d6862a0a85eeb5b5"
)
