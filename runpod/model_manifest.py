from pathlib import Path

REPOSITORY = "huihui-ai/Huihui-Qwen3.8-27B-abliterated-GGUF"
REVISION = "c4b90228246aef7ecc6cb2be9d80575a911a0f3a"
DIRECTORY = Path("/runpod-volume/morphly-qwen3.8-27b-q4-k")
READY_FILE = DIRECTORY / ".verified-revision"

SHARDS = {
    "Huihui-Qwen3.8-27B-abliterated-Q4_K.gguf": (
        16810714400, "6c2c13cef89238c3604d756b07b3ef5fafebbd61095feb8553ff449c95e4c1c6"
    ),
}
