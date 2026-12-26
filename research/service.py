"""Bounded authenticated retrieval API. Credentials never leave their intended upstream."""
import asyncio
import hashlib
import json
import os
import re
import secrets
import time
from collections import OrderedDict
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from urllib.parse import parse_qsl, urlsplit

import httpx
import tldextract
from ddgs import DDGS
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, ConfigDict, Field
from typing import Literal

from ahmia import INDEX, index_auth, onion_sources, search_index
from safety import clean, published, read_web, source_url, web_reader

PRIVATE_TOKEN = re.compile(r"(?i)\b(?:(?:sk[_-](?:live[_-]|test[_-])?|xpl_|rpa_|whsec_|bearer\s+)[a-z0-9._-]{12,}"
                           r"|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})")
DOMAIN = tldextract.TLDExtract(suffix_list_urls=(), cache_dir=None, include_psl_private_domains=True)


def integer(name, default, low, high):
    value = int(os.getenv(name, default))
    if not low <= value <= high:
        raise ValueError(f"{name} is outside its supported bounds")
    return value


class Settings:
    def __init__(self):
        self.token = os.getenv("RESEARCH_TOKEN", "")
        if self.token and len(self.token) < 24:
            raise ValueError("RESEARCH_TOKEN needs at least 24 characters")
        self.brave = os.getenv("BRAVE_SEARCH_API_KEY", "")
        self.brave_fallback_token = os.getenv("RESEARCH_BRAVE_FALLBACK_TOKEN", "")
        self.brave_fallback_origin = os.getenv("RESEARCH_BRAVE_FALLBACK_ORIGIN", "").rstrip("/")
        if self.brave_fallback_origin or self.brave_fallback_token:
            origin = urlsplit(self.brave_fallback_origin)
            if (len(self.brave_fallback_token) < 32 or origin.scheme != "https" or not origin.hostname
                    or origin.username is not None or origin.password is not None
                    or origin.path or origin.query or origin.fragment):
                raise ValueError("The Brave fallback needs a protected HTTPS origin and token")
        self.elastic = os.getenv("ELASTICSEARCH_URL", "").rstrip("/")
        self.elastic_auth = index_auth() if self.elastic else None
        self.max_queries = integer("RESEARCH_MAX_QUERIES", 4, 1, 4)
        self.deadline = integer("RESEARCH_TIMEOUT_SECONDS", 18, 4, 30)
        self.per_minute = integer("RESEARCH_REQUESTS_PER_MINUTE", 24, 1, 240)
        self.parallel = integer("RESEARCH_CONCURRENCY", 3, 1, 8)
        self.cache_seconds = integer("RESEARCH_CACHE_SECONDS", 300, 0, 1800)
        self.backend = os.getenv("DDGS_BACKEND", "brave,yahoo")
        self.hosts = {urlsplit(url).hostname for url in onion_sources()} if self.elastic else set()


class Search(BaseModel):
    model_config = ConfigDict(extra="forbid")
    query: str = Field(min_length=2, max_length=350)
    limit: int = Field(default=5, ge=1, le=8)


class Research(BaseModel):
    model_config = ConfigDict(extra="forbid")
    mode: Literal["web", "deep", "tor"]
    queries: list[str] = Field(min_length=1, max_length=4)
    limit: int = Field(default=6, ge=1, le=8)


def timestamp():
    return datetime.now(timezone.utc).isoformat()


def clean_query(query):
    query = clean(PRIVATE_TOKEN.sub("[redacted]", query), 350)
    if len(query) < 2:
        raise HTTPException(422, "Use a search query of at least two characters.")
    return query


def result(item, provider):
    url = source_url(item.get("href") or item.get("url"))
    return {"title": clean(item.get("title"), 180) or urlsplit(url).hostname, "url": url,
            "text": clean(item.get("body") or item.get("description"), 650), "provider": provider,
            "retrieved_at": timestamp(), "published_at": published(item.get("page_age")),
            "evidence": "search_excerpt"}


def rank(items, queries, limit):
    terms = set(re.findall(r"[\w-]{3,}", " ".join(queries).lower()))
    def score(item):
        title = set(re.findall(r"[\w-]{3,}", item["title"].lower()))
        body = set(re.findall(r"[\w-]{3,}", item["text"].lower()))
        return 2 * len(terms & title) + len(terms & body)
    seen_urls, seen_text, ranked = set(), set(), []
    for item in sorted(items, key=score, reverse=True):
        content = clean(item["text"].lower(), 750)
        digest = hashlib.sha256(content.encode()).digest() if len(content) >= 65 else None
        url = urlsplit(item["url"])
        params = tuple(sorted((key, value) for key, value in parse_qsl(url.query)
                              if not key.startswith("utm_") and key not in {"fbclid", "gclid"}))
        url_key = (url.hostname, url.path.rstrip("/"), params)
        if url_key in seen_urls or digest in seen_text:
            continue
        seen_urls.add(url_key)
        if digest:
            seen_text.add(digest)
        ranked.append(item)
    # Prefer different registered domains before additional results from their subdomains.
    domains = set()
    first, rest = [], []
    for item in ranked:
        hostname = urlsplit(item["url"]).hostname or ""
        domain = DOMAIN(hostname).top_domain_under_public_suffix or hostname
        (rest if domain in domains else first).append(item)
        domains.add(domain)
    return (first + rest)[:limit]


class Retrieval:
    def __init__(self, settings, web, upstream):
        self.settings = settings
        self.web = web
        self.upstream = upstream
        self.cache = OrderedDict()
        self.inflight = {}
        self.search_slots = asyncio.Semaphore(settings.parallel)
        self.fetch_slots = asyncio.Semaphore(settings.parallel)
        self.ddgs_slots = asyncio.Semaphore(settings.parallel)
        self.ddgs_workers = ThreadPoolExecutor(max_workers=settings.parallel, thread_name_prefix="morphly-ddgs")
        self.started = self.cache_hits = self.errors = self.active = 0
        self.minute = time.monotonic()
        self.minute_count = 0

    def admit(self):
        now = time.monotonic()
        if now - self.minute >= 60:
            self.minute, self.minute_count = now, 0
        if self.active >= self.settings.parallel or self.minute_count >= self.settings.per_minute:
            raise HTTPException(429, "Research capacity reached. Try again shortly.")
        self.active += 1
        self.minute_count += 1
        self.started += 1

    async def search(self, surface, query, limit):
        key = (surface, query.casefold(), limit)
        cached = self.cache.get(key)
        if cached and cached[0] > time.monotonic():
            self.cache_hits += 1
            self.cache.move_to_end(key)
            return cached[1]
        task = self.inflight.get(key)
        if not task:
            task = asyncio.create_task(self.fetch_and_cache(key, surface, query, limit))
            self.inflight[key] = task
        return await asyncio.shield(task)

    async def fetch_and_cache(self, key, surface, query, limit):
        try:
            async with self.search_slots:
                if surface == "tor":
                    if not self.settings.elastic:
                        raise RuntimeError("Onion index unavailable")
                    results = [item async for item in search_index(self.upstream, self.settings.elastic,
                        query, limit, self.settings.hosts, self.settings.elastic_auth)]
                else:
                    results = await self.regular(query, limit)
            if self.settings.cache_seconds and results:
                self.cache[key] = (time.monotonic() + self.settings.cache_seconds, results)
                if len(self.cache) > 192:
                    self.cache.popitem(last=False)
            return results
        except Exception:
            self.errors += 1
            return None
        finally:
            self.inflight.pop(key, None)

    async def regular(self, query, limit):
        has_fallback = self.settings.brave or self.settings.brave_fallback_origin
        try:
            async with asyncio.timeout(8):
                await self.ddgs_slots.acquire()
                try:
                    future = asyncio.get_running_loop().run_in_executor(self.ddgs_workers, self.ddgs_text, query, limit)
                except BaseException:
                    self.ddgs_slots.release()
                    raise
                future.add_done_callback(self.finish_ddgs)
                rows = await asyncio.shield(future)
            entries = self.web_entries(rows, "ddgs")
            if entries or not has_fallback:
                return entries
        except Exception:
            if not has_fallback:
                raise
        if not self.settings.brave:
            response = await self.upstream.post(
                self.settings.brave_fallback_origin + "/api/research/web-fallback",
                json={"query": query, "limit": limit},
                headers={"Authorization": "Bearer " + self.settings.brave_fallback_token},
                timeout=6,
            )
            response.raise_for_status()
            return self.web_entries(response.json().get("results", []), "brave")
        response = await self.upstream.get("https://api.search.brave.com/res/v1/web/search",
            params={"q": query, "count": min(limit, 8), "safesearch": "off"},
            headers={"X-Subscription-Token": self.settings.brave, "Accept": "application/json"})
        response.raise_for_status()
        return self.web_entries(response.json().get("web", {}).get("results", []), "brave")

    def ddgs_text(self, query, limit):
        return DDGS(timeout=4).text(query, backend=self.settings.backend, max_results=limit, safesearch="off")

    def finish_ddgs(self, future):
        self.ddgs_slots.release()
        if not future.cancelled():
            future.exception()  # A timed-out request no longer awaits this result.

    async def close(self):
        tasks = list(self.inflight.values())
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        self.ddgs_workers.shutdown(wait=False, cancel_futures=True)

    @staticmethod
    def web_entries(rows, provider):
        entries = []
        for row in rows:
            try:
                entries.append(result(row, provider))
            except (AttributeError, ValueError, TypeError):
                continue
        return entries

    async def enrich(self, item):
        try:
            async with self.fetch_slots:
                url, title, text, stamp = await read_web(self.web, item["url"])
            if text:
                return {**item, "url": url, "title": title or item["title"], "text": text[:2000],
                        "retrieved_at": timestamp(), "published_at": stamp or item["published_at"],
                        "evidence": "page_text"}
        except (ValueError, OSError, TimeoutError, asyncio.CancelledError) as error:
            if isinstance(error, asyncio.CancelledError):
                raise
        except Exception:  # Reading a source is optional. Preserve the labeled search excerpt.
            pass
        return item

    async def stages(self, mode, queries, limit):
        yield {"stage": "preparing"}
        yield {"stage": "connecting"}
        yield {"stage": "searching"}
        try:
            async with asyncio.timeout(self.settings.deadline):
                surface = "tor" if mode == "tor" else "web"
                batches = await asyncio.gather(*(self.search(surface, q, limit) for q in queries))
                if all(batch is None for batch in batches):
                    yield {"stage": "failed", "error": "Search provider unavailable."}
                    return
                initial = rank([item for batch in batches if batch for item in batch], queries, limit)
                yield {"stage": "reading"}
                if surface == "web":
                    initial = await asyncio.gather(*(self.enrich(item) for item in initial))
                yield {"stage": "verifying"}
                sources = rank(initial, queries, limit)
                yield {"stage": "completed", "sources": sources, "partial": any(batch is None for batch in batches)}
        except TimeoutError:
            self.errors += 1
            yield {"stage": "failed", "error": "Research exceeded its time limit."}


def create_app(settings=None, factory=Retrieval):
    settings = settings or Settings()

    @asynccontextmanager
    async def lifespan(app):
        async with web_reader() as reader, httpx.AsyncClient(timeout=5, follow_redirects=False, trust_env=False) as upstream:
            app.state.retrieval = factory(settings, reader, upstream)
            try:
                yield
            finally:
                await app.state.retrieval.close()

    app = FastAPI(title="Morphly Research", version="1.0", lifespan=lifespan, docs_url=None, redoc_url=None)

    @app.middleware("http")
    async def authenticate(request, call_next):
        if request.url.path == "/api/health":
            return await call_next(request)
        received = request.headers.get("Authorization", "")
        if not settings.token or not secrets.compare_digest(received.encode(), ("Bearer " + settings.token).encode()):
            return JSONResponse({"detail": "Authentication required."}, 401)
        if request.method == "POST":
            size = request.headers.get("Content-Length", "")
            if not size.isdecimal() or int(size) > 8192 or request.headers.get("Transfer-Encoding"):
                return JSONResponse({"detail": "A bounded JSON body is required."}, 413)
        return await call_next(request)

    @app.get("/api/health")
    async def health():
        return JSONResponse({"status": "ready" if settings.token else "unconfigured"}, 200 if settings.token else 503)

    @app.get("/api/status")
    async def status(request: Request):
        engine = request.app.state.retrieval
        onion = "disabled"
        if settings.elastic:
            try:
                check = await engine.upstream.head(f"{settings.elastic}/{INDEX}", timeout=2, auth=settings.elastic_auth)
                onion = "ready" if check.status_code == 200 else "unavailable"
            except httpx.HTTPError:
                onion = "unavailable"
        return {"providers": {"ddgs": "configured", "brave": bool(settings.brave or settings.brave_fallback_origin), "ahmia": onion},
                "active": engine.active, "requests": engine.started, "cache_hits": engine.cache_hits,
                "errors": engine.errors, "max_queries": settings.max_queries, "timeout_seconds": settings.deadline}

    async def run(request, mode, queries, limit, stream):
        queries = list(dict.fromkeys(clean_query(q) for q in queries))
        if len(queries) > min(settings.max_queries, 1 if mode == "web" else 4):
            raise HTTPException(422, "Too many queries for this research mode.")
        engine = request.app.state.retrieval
        engine.admit()
        async def events():
            try:
                async for event in engine.stages(mode, queries, limit):
                    yield event
            finally:
                engine.active -= 1
        if stream and "application/x-ndjson" in request.headers.get("Accept", ""):
            async def lines():
                async for event in events():
                    yield json.dumps(event, ensure_ascii=False) + "\n"
            return StreamingResponse(lines(), media_type="application/x-ndjson",
                                     headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"})
        last = {}
        async for last in events():
            pass
        return JSONResponse(last, 503 if last.get("stage") == "failed" else 200,
                            headers={"Cache-Control": "no-store"})

    @app.post("/api/search/web")
    async def search_web(body: Search, request: Request):
        return await run(request, "web", [body.query], body.limit, False)

    @app.post("/api/search/tor")
    async def search_tor(body: Search, request: Request):
        return await run(request, "tor", [body.query], body.limit, False)

    @app.post("/api/research")
    async def research(body: Research, request: Request):
        return await run(request, body.mode, body.queries, body.limit, True)

    return app


app = create_app()
