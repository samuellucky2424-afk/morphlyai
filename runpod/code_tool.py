"""Bounded tool loop for Morphly Code. Commands run in the workspace's sandbox, never on this worker."""
import json
import os
import re
import time
import urllib.error
import urllib.request
from urllib.parse import urlsplit

STEP_TOKENS = 2048
SUMMARY_TOKENS = 700
SUMMARY_SECONDS = 75
STEP_SECONDS = 180
TOOL_SECONDS = 58
RESERVED_TOKENS = 1200  # Tool definitions, chat template and rounding.
CHARACTERS_PER_TOKEN = 3
RUN = re.compile(r"[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}", re.IGNORECASE)
TOKEN = re.compile(r"[a-f0-9]{64}")


def definition(name, description, **properties):
    return {"type": "function", "function": {"name": name, "description": description, "parameters": {
        "type": "object", "additionalProperties": False, "required": list(properties),
        "properties": {key: {"type": "string", "description": value} for key, value in properties.items()},
    }}}


TOOLS = {
    "run_command": definition("run_command", "Run a Bash command in the sandbox and return its output and exit code.",
                              command="The Bash command. It stops after 40 seconds."),
    "write_file": definition("write_file", "Create or replace one text file in the sandbox.",
                             path="Path relative to the working directory.", content="The complete file content."),
    "web_search": definition("web_search", "Search the public web and return titles, links and excerpts.",
                             query="Concise public keywords, without private details."),
}


class ToolsClosed(Exception):
    """The workspace no longer accepts tools for this run."""


def tool_origin():
    origin = os.getenv("MORPHLY_TOOL_ORIGIN", "").rstrip("/")
    target = urlsplit(origin)
    if (target.scheme != "https" or not target.hostname or target.username is not None or target.password is not None
            or target.path or target.query or target.fragment):
        raise ValueError("The tool service is unavailable.")
    return origin


def code_request(value):
    if not isinstance(value, dict):
        raise ValueError("Invalid code request.")
    run, token, tools, steps = (value.get(key) for key in ("run", "token", "tools", "max_steps"))
    if (not isinstance(run, str) or not RUN.fullmatch(run) or not isinstance(token, str) or not TOKEN.fullmatch(token)
            or not isinstance(tools, list) or not tools or any(not isinstance(tool, str) for tool in tools)
            or isinstance(steps, bool) or not isinstance(steps, int) or not 1 <= steps <= 30):
        raise ValueError("Invalid code request.")
    names = [name for name in TOOLS if name in tools]
    if "run_command" not in names:
        raise ValueError("Invalid code request.")
    return {"origin": tool_origin(), "run": run, "token": token, "tools": names, "max_steps": steps}


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def call_workspace(code, name, arguments, timeout):
    """Run one tool. Tools change state, so a failed request is never repeated here."""
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    request = urllib.request.Request(
        code["origin"] + "/api/tools/run",
        data=json.dumps({"run": code["run"], "name": name, "arguments": arguments}).encode(),
        headers={"Authorization": "Bearer " + code["token"], "Content-Type": "application/json",
                 "User-Agent": "morphly-worker"},
    )
    try:
        with opener.open(request, timeout=timeout) as response:
            result = json.loads(response.read(262_144))
    except urllib.error.HTTPError as error:
        if error.code in (401, 403, 404):
            raise ToolsClosed from error
        if error.code in (400, 413):
            return "The tool arguments were rejected as missing or too long.", True
        if error.code == 503:
            return "The tool is temporarily unavailable.", False
        raise
    text = result["output"] if isinstance(result.get("output"), str) else ""
    if isinstance(result.get("exit_code"), int):
        text = f"Exit code: {result['exit_code']}\n{text}"
    return text or "No output.", True


def parsed_arguments(call, names):
    function = call.get("function") or {}
    if function.get("name") not in names:
        return None
    arguments = function.get("arguments")
    try:
        arguments = json.loads(arguments) if isinstance(arguments, str) else arguments
    except ValueError:
        return None
    return arguments if isinstance(arguments, dict) else None


def text_size(content):
    # Images are counted separately, in tokens.
    return sum(len(part.get("text", "")) for part in content) if isinstance(content, list) else len(content or "")


def size(messages):
    return sum(text_size(message.get("content")) + len(json.dumps(message.get("tool_calls") or "")) for message in messages)


def compact(messages, start, budget):
    """Shorten the oldest tool results, then old file bodies, until the conversation fits."""
    fitted = [dict(message) for message in messages]
    recent = max(start, len(fitted) - 2)
    for limit, stop in ((300, recent), (300, len(fitted))):
        for index in range(start, stop):
            if size(fitted) <= budget:
                return fitted
            message = fitted[index]
            if message["role"] == "tool" and len(message["content"]) > limit:
                message["content"] = message["content"][:limit] + "\n[Rest of the output removed to save space.]"
            elif message.get("tool_calls"):
                message["tool_calls"] = [shorten(call) for call in message["tool_calls"]]
    return fitted


def shorten(call):
    try:
        arguments = json.loads(call["function"]["arguments"])
    except ValueError:
        return call
    shorter = {key: value if len(str(value)) <= 300 else str(value)[:300] + " [removed to save space]"
               for key, value in arguments.items()}
    return {**call, "function": {**call["function"], "arguments": json.dumps(shorter)}}


def run_code(messages, code, complete, final_answer, context, deadline, details,
             execute=call_workspace, clock=time.monotonic, image_tokens=0):
    tools = [TOOLS[name] for name in code["tools"]]
    messages = list(messages)
    start = len(messages)
    steps = unavailable = 0

    def reply(choice, limit, seconds):
        budget = max(4000, (context - limit - RESERVED_TOKENS - image_tokens) * CHARACTERS_PER_TOKEN)
        for attempt in (1, 2):
            options = {"tools": tools, "tool_choice": choice, "parallel_tool_calls": False,
                       "max_tokens": limit, "temperature": 0.3}
            try:
                return complete(compact(messages, start, budget // attempt), options, max(5, seconds))["choices"][0]
            except urllib.error.HTTPError as error:
                # Code can use more tokens per character than expected, and a tool call cut off by the
                # token limit can fail to parse. Retry once with less history.
                if error.code not in (400, 500) or attempt == 2:
                    raise

    try:
        while steps < code["max_steps"] and unavailable < 2 and deadline - clock() > SUMMARY_SECONDS + 30:
            choice = reply("auto", STEP_TOKENS, min(STEP_SECONDS, deadline - clock() - SUMMARY_SECONDS))
            message = choice["message"]
            calls = (message.get("tool_calls") or [])[:1]
            if not calls:
                answer = final_answer(message)
                if not answer:
                    break
                yield {"answer": answer, "finish_reason": choice.get("finish_reason"), "code_steps": steps, **details}
                return
            steps += 1
            arguments = parsed_arguments(calls[0], code["tools"])
            name = (calls[0].get("function") or {}).get("name")
            call_id = f"call_{steps}"
            messages.append({"role": "assistant", "content": message.get("content") or "", "tool_calls": [{
                "id": call_id, "type": "function",
                "function": {"name": name if name in code["tools"] else code["tools"][0], "arguments": json.dumps(arguments or {})},
            }]})
            if arguments is None:
                output = "The tool call was cut off or invalid. Use a listed tool, and write long files in smaller parts."
            else:
                output, reached = execute(code, name, arguments, min(TOOL_SECONDS, max(5, deadline - clock() - 30)))
                unavailable = 0 if reached else unavailable + 1
            messages.append({"role": "tool", "tool_call_id": call_id, "content": output})
            yield {"code_step": steps}
        if unavailable >= 2:
            yield {"error": "The sandbox is unavailable.", "code_steps": steps}
            return
        messages.append({"role": "user", "content": "You cannot use more tools for this message. Summarize what you did, "
                         "what worked, and what is unfinished or untested."})
        choice = reply("none", SUMMARY_TOKENS, deadline - clock())
        answer = final_answer(choice["message"])
    except ToolsClosed:
        yield {"error": "The run is no longer open.", "code_steps": steps}
        return
    except (OSError, ValueError, KeyError, IndexError, TypeError, AttributeError) as error:
        print(f"Morphly Code stopped: {type(error).__name__}", flush=True)
        yield {"error": "The model did not finish.", "code_steps": steps}
        return
    if not answer:
        yield {"error": "No final answer was returned.", "code_steps": steps}
        return
    yield {"answer": answer, "finish_reason": choice.get("finish_reason"), "code_steps": steps, **details}
