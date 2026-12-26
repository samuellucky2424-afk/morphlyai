"""Refresh only operator-reviewed public onion seed URLs via the isolated Tor client."""
import asyncio
import hashlib
import os
from urllib.parse import urljoin, urlsplit

import httpx

from ahmia import INDEX, index_auth, index_options, onion_sources
from safety import MAX_BYTES, REDIRECTS, UnsafeSource, extract_page, source_url, text_only
from service import timestamp


async def read_onion(proxy, url, hosts):
    url = source_url(url, hosts)
    async with asyncio.timeout(25), httpx.AsyncClient(
        proxy=proxy, trust_env=False, follow_redirects=False, timeout=12,
        headers={"User-Agent": "MorphlyResearch/1.0", "Accept-Encoding": "identity",
                 "Accept": "text/html, text/plain"},
    ) as client:
        for _ in range(3):
            async with client.stream("GET", url) as response:
                if response.status_code in REDIRECTS and response.headers.get("Location"):
                    next_url = source_url(urljoin(url, response.headers["Location"]), hosts)
                    if urlsplit(url).hostname != urlsplit(next_url).hostname or not await respect_robots(proxy, next_url, hosts):
                        raise UnsafeSource("Redirect outside the seed's crawl policy")
                    url = next_url
                    continue
                response.raise_for_status()
                kind = text_only(response.headers)
                data = bytearray()
                async for part in response.aiter_raw():
                    data.extend(part)
                    if len(data) > MAX_BYTES:
                        raise UnsafeSource("Onion text exceeds the size limit")
                return url, kind, *extract_page(bytes(data), kind)
    raise UnsafeSource("Too many onion redirects")


async def respect_robots(proxy, seed, hosts):
    from urllib.robotparser import RobotFileParser
    robots_url = urljoin(seed, "/robots.txt")
    try:
        text = await read_robots(proxy, robots_url, hosts)
    except httpx.HTTPStatusError as error:
        return error.response.status_code in {404, 410}
    parser = RobotFileParser()
    parser.parse(text.splitlines())
    return parser.can_fetch("MorphlyResearch", seed)


async def read_robots(proxy, url, hosts):
    # Preserve line boundaries and require a direct robots response.
    url = source_url(url, hosts)
    async with asyncio.timeout(15), httpx.AsyncClient(
        proxy=proxy, trust_env=False, follow_redirects=False, timeout=10,
        headers={"User-Agent": "MorphlyResearch/1.0", "Accept-Encoding": "identity"},
    ) as client:
        async with client.stream("GET", url) as response:
            response.raise_for_status()
            kind = text_only(response.headers)
            if kind != "text/plain":
                raise UnsafeSource("Unexpected robots format")
            data = bytearray()
            async for part in response.aiter_raw():
                data.extend(part)
                if len(data) > 64_000:
                    raise UnsafeSource("Oversized robots file")
            return data.decode("utf8", errors="replace")


async def main(storage_client=httpx.AsyncClient):
    # Scrapy item class from the pinned upstream ahmia-crawler checkout.
    from ahmia_items import DocumentItem

    seeds = sorted(onion_sources())
    if len(seeds) > 20:
        raise SystemExit("At most 20 pre-reviewed seed pages can run in one refresh.")
    hosts = {urlsplit(url).hostname for url in seeds}
    proxy = os.environ["TOR_SOCKS_URL"]
    if urlsplit(proxy).scheme != "socks5h":
        raise SystemExit("An onion-only SOCKS5 proxy with remote resolution is required.")
    origin = os.environ["ELASTICSEARCH_URL"].rstrip("/")
    count = 0
    async with storage_client(timeout=6, trust_env=False, auth=index_auth()) as storage:
        check = await storage.head(f"{origin}/{INDEX}")
        if check.status_code == 404:
            (await storage.put(f"{origin}/{INDEX}", json=index_options())).raise_for_status()
        else:
            check.raise_for_status()
        for seed in seeds:
            try:
                if not await respect_robots(proxy, seed, hosts):
                    print("Skipped a seed under robots policy.")
                    continue
                resolved, kind, title, content, stamp = await read_onion(proxy, seed, hosts)
                if not content:
                    continue
                hostname = urlsplit(resolved).hostname
                document = dict(DocumentItem(url=resolved, title=title or hostname, content=content,
                                             domain=hostname, content_type=kind, updated_on=timestamp()))
                document["is_banned"] = False
                if stamp:
                    document["published_at"] = stamp
                document_id = hashlib.sha256(resolved.encode()).hexdigest()
                (await storage.put(f"{origin}/{INDEX}/_doc/{document_id}", params={"refresh": "wait_for"},
                                   json=document, timeout=18)).raise_for_status()
                count += 1
            except (ValueError, OSError, TimeoutError, httpx.HTTPError):
                print("A reviewed seed was unavailable or failed safety checks.")
    print(f"Indexed {count} of {len(seeds)} reviewed public seed pages.")
    return 0 if count else 1


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
