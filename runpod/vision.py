"""Validate attached images and fetch the pinned vision projector."""
import base64
import binascii
import hashlib
import time
import urllib.request

from model_manifest import BAKED_DIRECTORY, PROJECTOR, REPOSITORY, REVISION

MAX_IMAGES = 3
MAX_ENCODED_BYTES = 2_800_000
MAX_SIDE = 4096
MAX_PIXELS = 4_200_000
MAX_IMAGE_TOKENS = 2048
# Room kept for the longest accepted conversation and reply.
RESERVED_TOKENS = 5120


def image_size(data):
    """Read dimensions from the file header, before anything decodes the image."""
    if data.startswith(b"\x89PNG\r\n\x1a\n") and data[12:16] == b"IHDR":
        return int.from_bytes(data[16:20], "big"), int.from_bytes(data[20:24], "big")
    if data.startswith(b"\xff\xd8"):
        offset = 2
        while offset + 9 <= len(data) and data[offset] == 0xFF:
            marker = data[offset + 1]
            if marker == 0xFF:
                offset += 1
                continue
            if 0xC0 <= marker <= 0xCF and marker not in (0xC4, 0xC8, 0xCC):
                return int.from_bytes(data[offset + 7:offset + 9], "big"), int.from_bytes(data[offset + 5:offset + 7], "big")
            length = int.from_bytes(data[offset + 2:offset + 4], "big")
            if length < 2:
                break
            offset += 2 + length
    raise ValueError("Attach a JPEG or PNG image.")


def image_parts(images):
    """Accept inline images only, so a request can never make the worker open an address or a file."""
    if not isinstance(images, list) or not 1 <= len(images) <= MAX_IMAGES:
        raise ValueError("Attach between one and three images.")
    parts = []
    for image in images:
        if not isinstance(image, str) or len(image) > MAX_ENCODED_BYTES:
            raise ValueError("An attached image is too large.")
        header, separator, encoded = image.partition(",")
        if not separator or header not in ("data:image/jpeg;base64", "data:image/png;base64"):
            raise ValueError("Attach a JPEG or PNG image.")
        try:
            data = base64.b64decode(encoded, validate=True)
        except (binascii.Error, ValueError) as error:
            raise ValueError("An attached image is damaged.") from error
        width, height = image_size(data)
        if not 1 <= width <= MAX_SIDE or not 1 <= height <= MAX_SIDE or width * height > MAX_PIXELS:
            raise ValueError("An attached image has too many pixels.")
        parts.append({"type": "image_url", "image_url": {"url": image}})
    return parts


def with_images(messages, parts):
    *earlier, question = messages
    return [*earlier, {**question, "content": [*parts, {"type": "text", "text": question["content"]}]}]


def token_limit(context):
    return max(256, min(MAX_IMAGE_TOKENS, (context - RESERVED_TOKENS) // MAX_IMAGES))


def fetch_projector(directory, deadline):
    """Use the copy in the image, or keep one on worker disk. The model volume is shared with other endpoints."""
    name, size, expected = PROJECTOR
    baked = BAKED_DIRECTORY / name
    if baked.is_file() and baked.stat().st_size == size:
        return baked
    target = directory / name
    if target.is_file() and target.stat().st_size == size:
        return target
    directory.mkdir(parents=True, exist_ok=True)
    temporary = target.with_suffix(".part")
    started = time.monotonic()
    digest = hashlib.sha256()
    written = 0
    try:
        with urllib.request.urlopen(
            f"https://huggingface.co/{REPOSITORY}/resolve/{REVISION}/{name}", timeout=20,
        ) as response, temporary.open("wb") as file:
            while chunk := response.read(8 * 1024 * 1024):
                written += len(chunk)
                if time.monotonic() >= deadline or written > size:
                    raise OSError("The vision projector download stopped.")
                file.write(chunk)
                digest.update(chunk)
        if written != size or digest.hexdigest() != expected:
            raise OSError("The vision projector did not match its pinned hash.")
        temporary.replace(target)
    finally:
        temporary.unlink(missing_ok=True)
    print(f"Verified vision projector in {time.monotonic() - started:.1f}s", flush=True)
    return target
