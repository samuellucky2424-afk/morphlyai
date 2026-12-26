# Morphly Research test report

## Docker Compose follow-up

December 26, 2026. The full stack ran in a disposable Alpine Linux 3.25.1 VM on the Windows development machine. Docker Engine 29.10.2 and Compose 5.8.1 validated the configuration, built the three local images, pulled Elasticsearch 8.19.9, and started the stack. The Tor container bootstrapped in about 15 seconds. The Compose crawler indexed one reviewed page from the [Tor Project's public onion](https://onion.torproject.org/).

| Mode | Local API observation | Morphly browser check |
| --- | --- | --- |
| Web Search | 2,482.7 ms for four results on Python asyncio, with two full-page extracts and two labeled search excerpts. | Five numbered links. The first points to the [Python asyncio reference](https://docs.python.org/3/library/asyncio.html). |
| Deep Research | 2,814.3 ms for two queries and five results, with `partial: false`. | Seven numbered links from a separate successful run, including the [Python asyncio guide](https://docs.python.org/3/howto/asyncio.html) and a [Real Python tutorial](https://realpython.com/async-io-python/). |
| Dark Web Research | 124.0 ms for the indexed onion result and 3.1 ms on repeat. | One numbered link to the exact official onion address. Morphly displayed the Tor Browser note. |

DDGS was intermittent. The first Web query returned `503`, and a later repeat of the successful Python asyncio query also returned `503`. An initial Deep Research browser query failed and released its reservation. A later API run returned sources with `partial: true`. Brave had no live key configured in this test.

The running API rejected unauthenticated status access with `401` and emitted all six retrieval stages through completion over NDJSON. Only the research API published a host port, bound to the guest loopback. Both `index` and `tor-access` were internal networks. A crawler container could not open a direct outbound connection, and the Tor proxy rejected a clearnet request. A one-shot resource sample showed about 52 MiB for the API, 20 MiB for Tor, and 905 MiB for Elasticsearch after indexing.

The browser used Morphly’s local source-excerpt preview. This local run used no paid worker. See the staging results below for real Qwen behavior.

## RunPod staging

December 26, 2026. An isolated RunPod Serverless endpoint ran the pinned Huihui-Qwen3.8-27B GGUF with the project's llama.cpp worker. The endpoint allowed one 24 GB GPU at $0.75 per hour, with zero always-on workers and a five-second idle timeout. It reused the existing model volume and connected to the local research API over a temporary authenticated HTTPS tunnel. Production routing and deployments stayed unchanged.

The first request waited over five minutes with no GPU assigned and was canceled without inference. After switching staging to the broader 24 GB pool, the next request got an NVIDIA L4 in 23.8 seconds. Loading the model from the shared volume took 312.4 seconds. Qwen made a native Web Search tool call and Web Search emitted its completion event. The retrieval service also recorded a two-query Deep Research lookup and the official Tor Project onion lookup. RunPod ended the job after 364.0 seconds with `executionTimeout exceeded`, before returning the complete set of answers for citation review.

| Retrieval on the first allocated GPU run | Duration | Evidence |
| --- | --- | --- |
| Web Search | 3,780 ms | One query, five DDGS results. |
| Deep Research | 4,959 ms | Two queries, seven DDGS results, marked partial. |
| Dark Web Research | 41 ms | One result from the reviewed Tor Project onion index. |

The cache retry copied the GGUF to the worker's local disk in 61.6 seconds and loaded it in 69.7 seconds total. Its research connection failed after the temporary tunnel stopped answering, with an independently observed HTTP `530`. The local API stayed healthy. A replacement tunnel passed the authenticated Tor check and returned `401` without credentials before the final GPU request.

The final request, `b64d15bb-2981-4535-9c17-589fe0ddd1ac-e2`, completed within its three-minute execution cap. RunPod recorded 89.5 seconds in the queue and 80.1 seconds of execution. Local disk caching took 40.3 seconds, and Qwen was ready in 48.5 seconds. Each mode returned `research_planner: native`, a final answer and the numbered source metadata. The durations below exclude queueing and model load.

| Mode | Mode time | Retrieval | Citation check |
| --- | ---: | --- | --- |
| Web Search | 8.3 s | One query, five DDGS results in 3,271 ms. | References `[1]` and `[4]` map to the [Python asyncio guide](https://docs.python.org/3/howto/asyncio.html) and [standard library reference](https://docs.python.org/3/library/asyncio.html). |
| Deep Research | 19.6 s | Two queries, seven DDGS results in 5,407 ms, with `partial: false`. | References `[1]`, `[2]`, `[3]` and `[6]` map to the returned official reference and independent tutorials. The answer compared coroutine suspension and overlapping waits. Its limitation referred to the excerpt. The full official page discusses running coroutines concurrently, but that detail was beyond the 830-character excerpt given to Qwen. |
| Dark Web Research | 3.3 s | One query and one verified Ahmia index result in 47 ms. | Reference `[1]` maps to the exact [Tor Project onion URL](http://2gzyxa5ihm7nsggfxnu52rck2vv4rvmdlkiu3zzui5du4xyclen53wid.onion/). The cited text supports the answer about website isolation, trackers and clearing browsing data. |

The endpoint billing dashboard had posted $0.10 for the two earlier GPU requests when checked. The successful request's 80.1 seconds of execution is about $0.017 at the dashboard rate, with its billing entry still pending at the time of review. The endpoint finished with zero active and maximum workers, and zero queued or running jobs. The temporary HTTPS tunnels, research API and local index process were stopped, and the test credential was revoked.

## Earlier native proof of concept

December 25, 2026. Tests ran locally on the Windows development machine with Python 3.11 and Node.js 26. Tests used loopback listeners, a temporary wallet, public documentation pages and synthetic fixtures. No RunPod jobs or production writes were made. The timings below are individual observations on this machine.

## Performance and connectivity

| Check | Observed result |
| --- | --- |
| FastAPI health and status over loopback | HTTP 200 in 2.8 ms and 4.0 ms respectively. |
| DDGS Web Search with the Yahoo backend | HTTP 200 in 4,907.1 ms with four extracted public pages. The identical repeat took 772.9 ms with one search cache hit. Page reading runs again on cache hits. |
| Live two-query Deep Research with DDGS/Yahoo | HTTP 200 in 3,768.1 ms with four pages and one warm query. A second, more diverse pair took 5,446.8 ms with five results across three registered domains, three extracted pages, two labeled excerpts, and `partial: true` after one query failed. |
| DDGS provider failure with the DuckDuckGo backend | Web Search returned HTTP 503 in 1,198.7 ms. The retry returned HTTP 503 in 1,031.7 ms. The failed searches had zero cache hits. |
| Direct regular-web text reading | Tor Project public homepage in 2,715.7 ms with 1,096 characters. Python’s asyncio documentation in 944.8 ms with 3,690 characters. These tested the reader separately from search. |
| Fixture Deep Research, two concurrent queries | HTTP 200 in 43.1 ms with two deduplicated sources. Identical repeat took 4.3 ms and recorded two cache hits. Fixture queries each include a synthetic delay of 25 ms. |
| Local workspace on real DDGS failure | Research settled in 1,287 ms. Wallet charge and held balance both returned to zero for the run. Regular demo Chat then completed in 1,033 ms. |
| Native Tor public onion | The verified Windows Tor 0.4.9.18 expert bundle bootstrapped in about 15 seconds. The crawler’s robots check passed in 5,624.6 ms. The [Tor Project’s public onion](https://onion.torproject.org/) returned 1,096 characters of HTML-derived text in 2,491.4 ms through SOCKS. |
| Ahmia against local Elasticsearch 8.19.9 | The crawler created an index from the pinned upstream mapping and indexed one reviewed onion document in 11,835.3 ms. `POST /api/search/tor` returned the expected document in 160.0 ms, followed by 3.7 ms on the cache hit. The local browser rendered the numbered citation with the official onion URL and settled the fixed 18 demo credits. |
| Ahmia over an Elasticsearch HTTP fixture | The pinned Ahmia mapping and Scrapy item were exercised against a real onion response. The crawler produced one matching index document in 12,071.9 ms. The simulated search round trip returned the matching title and onion URL in 1.0 ms. |
| Tor endpoint with no configured index | HTTP 503 in 4.2 ms. |

The FastAPI worker used 76.90 MiB of RAM with a 77.25 MiB peak and 2.16 CPU-seconds after the successful Web and Deep runs. Native Tor showed a 54.57 MiB working set and peak, with 4.91 CPU-seconds through the first onion fetch. Elasticsearch used 849.52 MiB of RAM with an 866.00 MiB peak, a 192.5 MiB JVM heap in use, and 75.94 CPU-seconds after startup, indexing and lookup. These are process measurements, excluding the OS and launchers.

DDGS returned usable results through its Yahoo backend, which is now the default for this local proof of concept. DuckDuckGo, `auto`, Bing, Mojeek and Wikipedia checks returned no results or timed out during this run. Brave API fallback worked against an HTTP fixture. A real Brave key was unavailable for live testing.

## Automated and security checks

- `npm test` passed 26 tests. The new tests cover one-job payloads, research time/status and citation metadata parsing, and the loopback preview bridge. Existing account, wallet, checkout, and ordinary inference tests passed. The public site build passed.
- The repository's Postgres migrations passed an isolated research ledger check using PGlite. A successful run reserved 26 credits, charged 18 and released 8. Failed and canceled runs each released all 26 with no charge. Repeated reservation and settlement calls produced no additional ledger entries or balance changes. The fixture used no customer account.
- `python -m unittest discover -s tests -v` passed 10 tests. They cover bounded inputs, authorization, rate limits, request timeouts, concurrency, cache hits, deduplication, structured sources, fixture Ahmia results, and the Brave fallback.
- Offline fixtures confirmed blocked private/local URLs, disallowed protocols, credentials in URLs, redirected private access, non-public DNS answers, and attachment, oversized and compressed payload rejection. The HTML reader removed executable tags. The real reader tests fetched text over normal HTTPS.
- The local onion-only proxy rejected a normal Tor Project clearnet request before establishing a SOCKS connection. The local workspace displayed all three mode choices and restored its 8,000-credit balance after a Deep Research provider failure. At a 390 × 844 viewport the selector fit without horizontal page overflow.
- Mocked Qwen responses covered valid native tool calls, strict JSON fallback, skipping retrieval, invalid plans, provider errors, and preserving returned citation metadata. The prompt test confirmed that untrusted excerpts are bounded and separated from instructions, with no tools available to synthesis. These tests verify the software boundary. They cannot certify that a real model always rejects misleading source instructions or draws correct conclusions.
- Parsed `compose.yaml` and checked the Elasticsearch 8.19.9 image tag against Elastic’s registry during the native run. The later VM run exercised the Compose configuration and network isolation.

## Remaining production gates

- Verify the deployed app's live chat, wallet settlement, cancellation and progress playback against a stable staging research service. The real Qwen staging test exercised the worker directly and the local browser exercised the same citation renderer with preview output.
- Exercise a deliberate source conflict and a live structured fallback. The successful staging test used native calls in all three modes and found no conflicting sources. The optional Brave fallback remains verified only with a fixture.
