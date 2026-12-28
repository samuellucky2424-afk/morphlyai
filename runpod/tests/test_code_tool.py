import json
import os
import sys
import unittest
import urllib.error
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import worker
from code_tool import ToolsClosed, code_request, run_code

REQUEST = {"run": "550e8400-e29b-41d4-a716-446655440000", "token": "a" * 64,
           "tools": ["run_command", "write_file"], "max_steps": 4}
MESSAGES = [{"role": "system", "content": "System"}, {"role": "user", "content": "Print a number"}]


def tool(name, arguments):
    arguments = arguments if isinstance(arguments, str) else json.dumps(arguments)
    return {"content": None, "tool_calls": [{"id": "x", "function": {"name": name, "arguments": arguments}}]}


class CodeToolTests(unittest.TestCase):
    def run_loop(self, replies, execute, context=8192, clock=lambda: 0):
        self.sent = []
        replies = iter(replies)

        def complete(messages, options, timeout):
            self.sent.append((messages, options))
            reply = next(replies)
            if isinstance(reply, Exception):
                raise reply
            return {"choices": [{"message": reply, "finish_reason": "stop"}]}

        code = {**REQUEST, "origin": "https://morphly.example"}
        return list(run_code(MESSAGES, code, complete, worker.final_answer, context, 480, {}, execute, clock))

    def test_feeds_output_back_and_returns_the_answer(self):
        calls = []

        def execute(code, name, arguments, timeout):
            calls.append((name, arguments))
            return "Exit code: 0\n42", True

        result = self.run_loop([tool("run_command", {"command": "echo 42"}), {"content": "It printed 42."}], execute)
        self.assertEqual(calls, [("run_command", {"command": "echo 42"})])
        self.assertEqual(self.sent[1][0][-1], {"role": "tool", "tool_call_id": "call_1", "content": "Exit code: 0\n42"})
        self.assertEqual(result[-1]["answer"], "It printed 42.")
        self.assertEqual(result[-1]["code_steps"], 1)

    def test_stops_at_the_step_limit_and_asks_for_a_summary(self):
        result = self.run_loop([tool("run_command", {"command": "true"})] * 4 + [{"content": "Unfinished."}],
                               lambda *args: ("ok", True))
        self.assertEqual(result[-1]["answer"], "Unfinished.")
        self.assertEqual(self.sent[-1][1]["tool_choice"], "none")

    def test_invalid_and_unlisted_calls_never_run(self):
        result = self.run_loop([tool("write_file", '{"path": "a.py", "content": "pri'), tool("web_search", {"query": "x"}),
                                {"content": "Done."}], lambda *args: self.fail("must not run"))
        self.assertEqual(result[-1]["answer"], "Done.")
        self.assertIn("cut off or invalid", self.sent[1][0][-1]["content"])

    def test_closed_runs_and_unavailable_sandboxes_end_the_job(self):
        def closed(*args):
            raise ToolsClosed

        self.assertIn("error", self.run_loop([tool("run_command", {"command": "true"})], closed)[-1])
        result = self.run_loop([tool("run_command", {"command": "true"})] * 2, lambda *args: ("offline", False))
        self.assertEqual(result[-1]["error"], "The sandbox is unavailable.")

    def test_history_fits_the_context_and_retries_once_when_it_does_not(self):
        too_large = urllib.error.HTTPError("http://local", 400, "too large", {}, None)
        self.run_loop([tool("run_command", {"command": "seq 9"}), tool("run_command", {"command": "seq 9"}), too_large,
                       {"content": "Done."}], lambda *args: ("9" * 8000, True))
        sizes = [sum(len(message["content"] or "") for message in messages) for messages, _ in self.sent]
        self.assertLess(sizes[2], (8192 - 2048 - 1200) * 3)
        self.assertLess(sizes[3], sizes[2])

    def test_leaves_time_for_a_summary(self):
        result = self.run_loop([{"content": "Out of time."}], lambda *args: self.fail("must not run"), clock=lambda: 400)
        self.assertEqual(result[-1]["answer"], "Out of time.")

    def test_requires_a_secure_configured_origin_and_a_bounded_request(self):
        for origin in ("", "http://morphly.example", "https://user:pass@morphly.example", "https://morphly.example/path"):
            with patch.dict(os.environ, {"MORPHLY_TOOL_ORIGIN": origin}), self.assertRaises(ValueError):
                code_request(REQUEST)
        with patch.dict(os.environ, {"MORPHLY_TOOL_ORIGIN": "https://morphly.example"}):
            self.assertEqual(code_request({**REQUEST, "origin": "https://other.example"})["origin"], "https://morphly.example")
            for change in ({"token": "short"}, {"tools": ["shell"]}, {"max_steps": 500}, {"run": "../x"}):
                with self.assertRaises(ValueError):
                    code_request({**REQUEST, **change})

    def test_worker_rejects_code_without_configuration_and_bounds_the_context(self):
        job = {"input": {"messages": MESSAGES, "deep_reasoning": False, "code": REQUEST}}
        with patch.dict(os.environ, {"MORPHLY_TOOL_ORIGIN": ""}), patch.object(worker, "ensure_llama") as start:
            self.assertEqual(list(worker.handler(job)), [{"error": "Code is unavailable."}])
            start.assert_not_called()
        for value, expected in (("", 8192), ("32768", 32768), ("100", 8192), ("many", 8192), ("999999", 131072)):
            with patch.dict(os.environ, {"MORPHLY_CONTEXT_TOKENS": value}):
                self.assertEqual(worker.context_tokens(), expected)


if __name__ == "__main__":
    unittest.main()
