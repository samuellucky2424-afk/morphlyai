"""Stage the pinned GGUF on a mounted Runpod volume and verify its shards."""
import hashlib
import time
import urllib.request

from model_manifest import DIRECTORY, READY_FILE, REPOSITORY, REVISION, SHARDS


def valid(path, size, expected_sha, deadline):
    if not path.is_file() or path.stat().st_size != size:
        return False
    with path.open("rb") as file:
        digest = hashlib.sha256()
        while chunk := file.read(8 * 1024 * 1024):
            if time.monotonic() >= deadline:
                raise TimeoutError("Model staging timed out.")
            digest.update(chunk)
        return digest.hexdigest() == expected_sha


def main(max_seconds=840):
    deadline = time.monotonic() + max_seconds
    DIRECTORY.mkdir(parents=True, exist_ok=True)
    READY_FILE.unlink(missing_ok=True)
    for name, (size, sha) in SHARDS.items():
        target = DIRECTORY / name
        if valid(target, size, sha, deadline):
            continue
        url = f"https://huggingface.co/{REPOSITORY}/resolve/{REVISION}/{name}"
        print(f"Staging {name}", flush=True)
        try:
            with urllib.request.urlopen(url, timeout=30) as response, target.open("wb") as file:
                digest = hashlib.sha256()
                bytes_written = 0
                while chunk := response.read(8 * 1024 * 1024):
                    if time.monotonic() >= deadline:
                        raise TimeoutError("Model staging timed out.")
                    bytes_written += len(chunk)
                    if bytes_written > size:
                        raise ValueError("Unexpected shard size.")
                    file.write(chunk)
                    digest.update(chunk)
            if bytes_written != size or digest.hexdigest() != sha:
                raise ValueError("Shard verification failed.")
        except (OSError, ValueError):
            target.unlink(missing_ok=True)
            raise
        print(f"Verified {name}", flush=True)
    READY_FILE.write_text(REVISION, encoding="ascii")


if __name__ == "__main__":
    main()
