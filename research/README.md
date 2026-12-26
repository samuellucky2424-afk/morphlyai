# Morphly Research

Morphly’s research service runs separately from the Qwen GPU worker and the application database. It retrieves public text and supplies evidence to the existing RunPod Serverless Qwen/llama.cpp worker. The worker plans and synthesizes within one job. Regular Chat, Deep Reasoning, Build, Templates, authentication, chat history and the wallet keep their existing paths.

| Mode | Scope | Query budget |
| --- | --- | --- |
| Web Search | DDGS, with the Brave Search API as an optional fallback | 1 |
| Deep Research | Regular web, with independent searches in parallel | Up to 4 |
| Dark Web Research | Morphly’s self-hosted index of reviewed public Tor pages | 1 from the workspace |

The [test report](TEST-REPORT.md) records which parts ran against real services and which ran against fixtures.

## Local Docker proof of concept

Use a local Docker engine with Linux containers and Docker Compose v2.33.1 or later. Allow around 2–3 GiB of memory for Docker. Compose publishes the FastAPI listener at `127.0.0.1:8310`. Elasticsearch and the onion-only Tor proxy are reachable on their respective private networks.

Run these commands in PowerShell from the repository root to create the local configuration file.

```powershell
Set-Location research
Copy-Item .env.example .env
python -c "import secrets; print('RESEARCH_TOKEN=' + secrets.token_urlsafe(32))"
```

Set the generated value in `.env` and leave `BRAVE_SEARCH_API_KEY` blank to test DDGS alone. Validate the configuration before starting the services.

```powershell
docker compose config --quiet
docker compose up --build -d
docker compose ps
docker compose logs --tail 30 tor
```

Once Tor reports `Bootstrapped 100%`, build and run the one-shot crawler, then query the index. The default seed is the [Tor Project’s public onion mirror](https://onion.torproject.org/). If a seed is unavailable, check the crawler exit status and logs before rerunning it.

```powershell
docker compose --profile crawl build crawler
docker compose --profile crawl run --rm crawler
```

Add public seeds through `onion-sources.json` only after reviewing each site and its crawling terms. The crawler checks `robots.txt`, processes at most 20 seed pages per refresh, and follows only policy-checked redirects on the same host. It does not recursively discover new sites. The API uses the reviewed list again at query and result validation time. Rebuild the API and crawler after changing that list. Run `docker compose down` to stop the local stack and keep the indexed data.

The image builds use a pinned [Ahmia crawler](https://github.com/ahmia/ahmia-crawler/tree/b6a75e6beac41af20f0916975ef6c6bbaac6bc68) document type and [Ahmia index](https://github.com/ahmia/ahmia-index/tree/9b99b6da0c35cbf81d5820a2fd05697ce3aca5c5) mapping, with an optional publication date added. Morphly supplies the seed crawler, search API and interface in place of the [Ahmia Django site](https://github.com/ahmia/ahmia-site). There is no dependency on the public Ahmia search website.

### Test regular web without Docker

Use Python 3.11+ from the `research` directory. Tor indexing needs the isolated stack above.

```powershell
python -m venv .venv
& .\.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:RESEARCH_TOKEN = '<same local value as above>'
& .\.venv\Scripts\python.exe -m uvicorn service:app --host 127.0.0.1 --port 8310 --no-access-log
```

Use another terminal at the repository root to start the workspace.

```powershell
$env:MORPHLY_LOCAL_RESEARCH_ORIGIN = 'http://127.0.0.1:8310'
$env:MORPHLY_LOCAL_RESEARCH_TOKEN = '<same local value as above>'
npm ci
npm start
```

Open [Morphly on localhost](http://127.0.0.1:4173/), select **Web Research** and choose a mode. This free Node/SQLite preview displays source excerpts, uses a simple second query for Deep Research, and does not submit GPU jobs. A staging Qwen worker is required to test generated queries and final synthesis end to end. Use `npm test` at the repository root and `python -m unittest discover -s tests -v` from `research` for the automated checks.

## API

The research API is server-to-server. Protected routes require `Authorization: Bearer <RESEARCH_TOKEN>`. POST requests use `Content-Type: application/json` and a `Content-Length` of at most 8 KiB. Queries are capped at 350 characters and responses at eight sources.

| Method and path | Request | Response |
| --- | --- | --- |
| `GET /api/health` | No authentication | Listener readiness. Returns `503` with an unset token. |
| `GET /api/status` | Bearer token | Provider configuration, onion index availability and process-local counters. |
| `POST /api/search/web` | `{"query":"Tor Project onion documentation","limit":4}` | Completed regular-web retrieval, or a `503` provider failure. |
| `POST /api/search/tor` | `{"query":"Tor Project","limit":4}` | Completed retrieval from the reviewed onion index, or a `503` provider failure. |
| `POST /api/research` | `{"mode":"deep","queries":["Tor onion services documentation","onion services architecture"],"limit":6}` | Final JSON or NDJSON progress, selected by the `Accept` request header. |

Valid `mode` values are `web`, `deep` and `tor`. An example response follows. Dates are UTC and `published_at` is `null` when unavailable.

```json
{
  "stage": "completed",
  "partial": false,
  "sources": [{
    "title": "Tor Project",
    "url": "https://www.torproject.org/",
    "text": "Extracted source text",
    "provider": "ddgs",
    "retrieved_at": "2026-12-25T12:00:00+00:00",
    "published_at": null,
    "evidence": "page_text"
  }]
}
```

Evidence is `page_text`, `search_excerpt` when the page could not be read, or `indexed_text` from the onion index. A completed search with zero hits returns an empty list. `partial: true` means at least one query failed while another returned a result. Invalid data returns `422`, missing authorization `401`, oversized bodies `413`, and exhausted capacity `429`.

For streaming progress, send `Accept: application/x-ndjson` to `POST /api/research`. The service yields `preparing`, `connecting`, `searching`, `reading`, and `verifying` followed by a terminal `completed` or `failed` event. The worker adds `generating` and reports final completion after synthesis. Since streaming headers have already been sent, inspect the terminal event even if the HTTP status is `200`. The workspace uses its existing job poll to pick up worker progress. Adjacent stages can arrive between polls.

```powershell
curl.exe --no-buffer http://127.0.0.1:8310/api/research `
  -H "Authorization: Bearer $env:RESEARCH_TOKEN" `
  -H 'Content-Type: application/json' -H 'Accept: application/x-ndjson' `
  --data-raw '{"mode":"deep","queries":["Tor Project onion documentation","onion service architecture"],"limit":4}'
```

## Environment and budgets

| Placement | Variables |
| --- | --- |
| Research API | `RESEARCH_TOKEN` (required, at least 24 characters), `DDGS_BACKEND` (defaults to `brave,yahoo`), optional `BRAVE_SEARCH_API_KEY`. To use the workspace's Brave key instead, set `RESEARCH_BRAVE_FALLBACK_ORIGIN` to the workspace HTTPS origin and set `RESEARCH_BRAVE_FALLBACK_TOKEN` to the same dedicated secret as `MORPHLY_RESEARCH_FALLBACK_TOKEN` on Vercel. |
| Research API budgets | `RESEARCH_MAX_QUERIES` (default 4), `RESEARCH_REQUESTS_PER_MINUTE` (24 per process), `RESEARCH_TIMEOUT_SECONDS` (18), `RESEARCH_CONCURRENCY` (3 active requests and separate search/fetch concurrency budgets), `RESEARCH_CACHE_SECONDS` (300). |
| Index and crawler | `ELASTICSEARCH_URL`, optional paired `ELASTICSEARCH_USERNAME` and `ELASTICSEARCH_PASSWORD`, optional `ONION_SOURCES_FILE`. The crawler also needs `TOR_SOCKS_URL`; Compose wires both services’ private addresses. |
| Local workspace | `MORPHLY_LOCAL_RESEARCH_ORIGIN` and `MORPHLY_LOCAL_RESEARCH_TOKEN`. The local bridge accepts a loopback HTTP address. |
| RunPod worker | `RESEARCH_SERVICE_ORIGIN` and `RESEARCH_SERVICE_TOKEN`. The worker requires HTTPS, with explicit `RESEARCH_ALLOW_LOCAL_HTTP=1` for a loopback-only test. `RESEARCH_NATIVE_TOOL_CALLS=0` optionally skips the native tool attempt on a template that has proved incompatible. |
| Vercel server | `MORPHLY_ADVANCED_RESEARCH=1` enables Web Search and Deep Research on the RunPod text path. Add `MORPHLY_RESEARCH_TOR=1` separately after the onion index has passed staging tests. Both flags default off. Set `MORPHLY_RESEARCH_HEALTH_ORIGIN` to the research service's HTTPS origin to check availability before submitting a GPU job. |

Web Search and Deep Research request SafeSearch off. DDGS uses the Brave and Yahoo backends by default. The current DDGS Yahoo backend applies its own provider defaults. The optional Brave API also receives the explicit SafeSearch setting.

The service keeps bounded, process-local search results and coalesces matching in-flight searches. Cached snippets still pass through page retrieval for current evidence. Vercel continues to enforce the wallet reservation, charge and refund and the existing RunPod spend limit. A failed research result releases the user’s credit hold when reconciled. RunPod can still bill for time already used by a job.

## RunPod integration and deployment checklist

The existing worker starts llama.cpp with `--jinja` and exposes an internal OpenAI-compatible `/v1/chat/completions` endpoint. The pre-change worker accepted text messages only. The updated worker tries a single native tool call and validates its name and arguments. When the model/template omits a valid native call, the same model emits a constrained JSON plan. Invalid plans fail closed. With a valid plan the worker uses only the user-selected search surface. For requests that can be answered directly, the planner may skip retrieval entirely. Standard Chat operates without these research dependencies. [llama.cpp server documentation](https://github.com/ggml-org/llama.cpp/tree/master/tools/server)

Source excerpts reach the final-generation prompt as numbered untrusted evidence. Provider keys and full source URLs stay outside that prompt. The final call has no tools. The UI turns `[1]`, `[2]` and other supported references into links from the job’s returned source list. “Verifying information” refers to source checks and deduplication during retrieval. The final response is instructed to identify conflicting or weak claims. Human verification is still needed for important conclusions.

Follow these steps in staging before an approved production rollout.

1. Run the Compose checks on a local Docker host, seed the index and verify the official onion citation. The sample Compose file uses an isolated, unauthenticated Elasticsearch for local development.
2. Put the standalone research service behind a TLS reverse proxy. Require bearer authentication, enforce a request-size/time limit and an external rate limit, and keep the health endpoint private where possible. Give it no routes or credentials for the application database. Configure explicit egress controls outside the application to deny private and link-local destinations and use a vetted DNS resolver. Give the Tor daemon its own outbound network and keep the SOCKS listener private. Enable Elasticsearch authentication and TLS, with separate search-only and crawler credentials.
3. Run the test against a staging copy of the existing worker after approving GPU use. Set the protected RunPod variables, then enable the app flag in staging. Capture whether the worker reports `native` or `structured`, verify citation accuracy against the actual pages, and measure `preparing` through `completed` on a warm worker and on an approved cold start. Check shutdown, refunds, and ordinary Chat with retrieval disabled.
4. Enable Tor separately after checking index freshness, letting the operator control refreshes. Roll back the workspace flags to restore the prior research route. Pause crawler refreshes without interrupting Chat.

The crawler and API use text-only parsing with byte and time limits, DNS and redirect checks, no page-side script execution, and no forwarding of user cookies or application secrets. Regex redaction covers common credential formats. Search providers still receive selected query words, so research queries should contain public information only. Prompt isolation limits what a hostile webpage can trigger. It cannot guarantee that a generated summary is factually correct.
