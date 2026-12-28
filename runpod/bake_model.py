"""Download one pinned model file into the image while it is built."""
import hashlib
import sys
import urllib.request

from model_manifest import BAKED_DIRECTORY, PROJECTOR, REPOSITORY, REVISION, SHARDS


def bake(name):
    size, expected = {**SHARDS, PROJECTOR[0]: PROJECTOR[1:]}[name]
    BAKED_DIRECTORY.mkdir(parents=True, exist_ok=True)
    digest = hashlib.sha256()
    written = 0
    url = f"https://huggingface.co/{REPOSITORY}/resolve/{REVISION}/{name}"
    with urllib.request.urlopen(url, timeout=60) as response, (BAKED_DIRECTORY / name).open("wb") as file:
        while chunk := response.read(8 * 1024 * 1024):
            file.write(chunk)
            digest.update(chunk)
            written += len(chunk)
    # A mismatch stops the build, so an unverified file never reaches a worker.
    if written != size or digest.hexdigest() != expected:
        raise SystemExit(f"{name} did not match its pinned hash.")
    print(f"Verified {name}", flush=True)


if __name__ == "__main__":
    bake(sys.argv[1])
