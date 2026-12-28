import base64
import hashlib
import io
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import bake_model
import vision
import worker

MESSAGES = [{"role": "system", "content": "System"}, {"role": "user", "content": "What is this?"}]


def png(width, height):
    return b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR" + width.to_bytes(4, "big") + height.to_bytes(4, "big") + bytes(20)


def jpeg(width, height):
    app = b"\xff\xe0\x00\x10" + bytes(14)
    return b"\xff\xd8" + app + b"\xff\xc0\x00\x11\x08" + height.to_bytes(2, "big") + width.to_bytes(2, "big") + bytes(12)


def url(data, kind="png"):
    return f"data:image/{kind};base64," + base64.b64encode(data).decode()


class VisionTests(unittest.TestCase):
    def run_job(self, images, ready=True, **extra):
        seen = []

        def infer(messages, deep):
            seen.append(messages)
            return {"answer": "ok"}

        with patch.object(worker, "ensure_llama"), patch.object(worker, "infer", infer), patch.object(worker, "vision_ready", ready):
            output = list(worker.handler({"input": {"deep_reasoning": False, "messages": MESSAGES, "images": images, **extra}}))
        return output, seen

    def test_attaches_images_to_the_last_question(self):
        images = [url(png(1200, 900)), url(jpeg(800, 600), "jpeg")]
        output, seen = self.run_job(images)
        self.assertEqual(output, [{"answer": "ok"}])
        self.assertEqual(seen[0][0], MESSAGES[0])
        self.assertEqual([part["type"] for part in seen[0][1]["content"]], ["image_url", "image_url", "text"])
        self.assertEqual(seen[0][1]["content"][2]["text"], "What is this?")

    def test_rejects_addresses_files_and_oversized_images(self):
        for image in ("https://example.com/a.png", "file:///etc/passwd", "data:image/svg+xml;base64,AAAA", "data:image/png;base64,@@",
                      url(b"not an image"), url(png(60000, 60000)), url(png(4096, 4096)), url(png(0, 5)), url(b"\xff\xd8\xff\xe0\x00\x00", "jpeg"),
                      "data:image/png;base64," + "A" * vision.MAX_ENCODED_BYTES, 7):
            output, seen = self.run_job([image])
            self.assertIn("error", output[0], str(image)[:40])
            self.assertEqual(seen, [])
        for images in ([], [url(png(5, 5))] * 4, "x"):
            self.assertIn("error", self.run_job(images)[0][0])

    def test_shows_images_to_code_and_describes_them_for_research(self):
        seen = []

        def complete(messages, options, timeout):
            seen.append(messages)
            return {"choices": [{"message": {"content": "A Honda generator, model EU22i."}, "finish_reason": "stop"}]}

        images = [url(png(5, 5))]
        code = {"run": "12345678-1234-4234-8234-123456789012", "token": "a" * 64, "tools": ["run_command"], "max_steps": 3}
        with patch.dict("os.environ", {"MORPHLY_TOOL_ORIGIN": "https://example.com"}), patch.object(worker, "research_completion", complete):
            output, _ = self.run_job(images, code=code)
        self.assertEqual(output[-1]["answer"], "A Honda generator, model EU22i.")
        self.assertEqual([part["type"] for part in seen[0][1]["content"]], ["image_url", "text"])

        asked = []

        def research(question, mode, *_):
            asked.append(question)
            yield {"answer": "ok"}

        with patch.dict("os.environ", {"RESEARCH_SERVICE_ORIGIN": "https://example.com", "RESEARCH_SERVICE_TOKEN": "t"}), \
                patch.object(worker, "research_completion", complete), patch.object(worker, "run_research", research):
            self.assertEqual(self.run_job(images, research_mode="web")[0], [{"answer": "ok"}])
            self.assertEqual(asked, ["What is this?\n\nWhat the attached images show:\nA Honda generator, model EU22i."])
            with patch.object(worker, "research_completion", side_effect=OSError("busy")):
                self.assertEqual(self.run_job(images, research_mode="web")[0],
                                 [{"research_stage": "failed", "error": "The attached images could not be read."}])

    def test_reports_missing_vision_and_keeps_text_working(self):
        self.assertEqual(self.run_job([url(png(5, 5))], ready=False), ([{"error": "Image reading is unavailable."}], []))
        self.assertEqual(self.run_job(None, ready=False)[0], [{"answer": "ok"}])

    def test_starts_without_vision_when_the_projector_fails(self):
        for download, starts, expected, ready in (
            ({"return_value": Path("/p")}, ["process"], [Path("/p")], True),
            ({"return_value": Path("/p")}, [None, "process"], [Path("/p"), None], False),
            ({"side_effect": OSError("offline")}, ["process"], [None], False),
        ):
            with patch.object(worker, "fetch_projector", **download), patch.object(worker, "prepare_model", return_value=("m", True)), \
                    patch.object(worker, "start_llama", side_effect=starts) as start, patch("builtins.print"):
                self.assertEqual(worker.launch_llama(), "process")
                self.assertEqual([call.args[2] for call in start.call_args_list], expected)
                self.assertEqual(worker.vision_ready, ready)
        worker.vision_ready = False

    def test_keeps_only_a_verified_projector(self):
        data = b"projector"
        for expected, works in ((hashlib.sha256(data).hexdigest(), True), ("0" * 64, False)):
            with tempfile.TemporaryDirectory() as folder, patch.object(vision, "PROJECTOR", ("p.gguf", len(data), expected)), \
                    patch("urllib.request.urlopen", return_value=io.BytesIO(data)), patch("builtins.print"):
                if works:
                    self.assertEqual(vision.fetch_projector(Path(folder), time.monotonic() + 5).read_bytes(), data)
                else:
                    self.assertRaises(OSError, vision.fetch_projector, Path(folder), time.monotonic() + 5)
                self.assertEqual([path.name for path in Path(folder).iterdir()], ["p.gguf"] if works else [])

    def test_prefers_files_built_into_the_image(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(vision, "PROJECTOR", ("p.gguf", 3, "")), \
                patch.object(vision, "BAKED_DIRECTORY", Path(folder)), patch.object(worker, "BAKED_DIRECTORY", Path(folder)), \
                patch.object(worker, "SHARDS", {"m.gguf": (5, "")}), patch("builtins.print") as log:
            Path(folder, "m.gguf").write_bytes(b"tiny")
            self.assertIsNone(worker.baked_model())
            self.assertRaises(RuntimeError, worker.prepare_model, time.monotonic() + 5)
            Path(folder, "m.gguf").write_bytes(b"model")
            Path(folder, "p.gguf").write_bytes(b"mmp")
            self.assertEqual(worker.prepare_model(time.monotonic() + 5), (str(Path(folder, "m.gguf")), True))
            self.assertEqual(vision.fetch_projector(Path(folder, "cache"), time.monotonic() + 5), Path(folder, "p.gguf"))
            worker.read_ahead(worker.baked_model())
            self.assertIn("Read the model", log.call_args.args[0])
            [output] = worker.handler({"input": {"operation": "disk_check"}})
            self.assertEqual(set(output["disk_check"]), {"in_memory", "from_disk"})

    def test_stops_the_build_when_a_download_does_not_match(self):
        data = b"projector"
        for size, expected, works in ((9, hashlib.sha256(data).hexdigest(), True), (9, "0" * 64, False), (8, hashlib.sha256(data).hexdigest(), False)):
            with tempfile.TemporaryDirectory() as folder, patch.object(bake_model, "PROJECTOR", ("p.gguf", size, expected)), \
                    patch.object(bake_model, "BAKED_DIRECTORY", Path(folder)), patch("urllib.request.urlopen", return_value=io.BytesIO(data)), patch("builtins.print"):
                if works:
                    bake_model.bake("p.gguf")
                    self.assertEqual(Path(folder, "p.gguf").read_bytes(), data)
                else:
                    self.assertRaises(SystemExit, bake_model.bake, "p.gguf")

    def test_checks_the_bundled_samples(self):
        with patch.object(worker, "ensure_llama"), patch.object(worker, "vision_ready", True), \
                patch.object(worker, "infer", return_value={"answer": "ok"}) as infer, patch.object(worker, "gpu_snapshot", return_value={}):
            [output] = worker.handler({"input": {"operation": "vision_check"}})
        self.assertEqual([result.get("answer") for result in output["vision_check"]], ["ok"] * 5 + [None])
        self.assertIn("error", output["vision_check"][-1])
        self.assertEqual(len(infer.call_args.args[0][-1]["content"]), 4)

    def test_leaves_room_for_text(self):
        for context in (8192, 32768):
            self.assertLessEqual(vision.token_limit(context) * vision.MAX_IMAGES + vision.RESERVED_TOKENS, max(context, 8192))
        self.assertEqual(vision.token_limit(32768), 2048)


if __name__ == "__main__":
    unittest.main()
