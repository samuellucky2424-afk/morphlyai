"""Network and document boundaries shared by the web reader and onion indexer."""
import asyncio
import ipaddress
import re
import socket
from datetime import date
from urllib.parse import urljoin, urlsplit, urlunsplit

import aiohttp
from aiohttp.abc import AbstractResolver
from bs4 import BeautifulSoup

MAX_BYTES = 320_000
ONION = re.compile(r"[a-z2-7]{56}\.onion\Z")
DNS = re.compile(r"(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,62}\Z")
REDIRECTS = {301, 302, 303, 307, 308}
FORBIDDEN_TLDS = {"localhost", "local", "internal", "test", "invalid", "example", "arpa", "onion"}
TEXT_TYPES = {"text/html", "text/plain", "application/xhtml+xml"}
TRANSLATED_IPV6 = (ipaddress.ip_network("64:ff9b::/96"), ipaddress.ip_network("64:ff9b:1::/48"))


class UnsafeSource(ValueError):
    pass


def source_url(value, onion_hosts=None):
    if not isinstance(value, str) or not 0 < len(value) <= 2048 or re.search(r"[\x00-\x20\x7f\\]", value):
        raise UnsafeSource("Invalid URL")
    try:
        parsed = urlsplit(value)
        scheme, host = parsed.scheme, parsed.hostname or ""
        port = parsed.port
    except ValueError as exc:
        raise UnsafeSource("Invalid URL") from exc
    if (scheme not in {"http", "https"} or not host or parsed.username is not None
            or parsed.password is not None or port not in {None, 443 if scheme == "https" else 80}):
        raise UnsafeSource("Only normal HTTP(S) sources are allowed")
    if onion_hosts is not None:
        if not ONION.fullmatch(host) or host not in onion_hosts:
            raise UnsafeSource("Onion host is outside the reviewed source list")
    elif not DNS.fullmatch(host) or host.rsplit(".", 1)[-1] in FORBIDDEN_TLDS:
        raise UnsafeSource("Only public DNS hostnames are allowed")
    return urlunsplit((scheme, host, parsed.path or "/", parsed.query, ""))


def public_addresses(records):
    if not records:
        raise UnsafeSource("No addresses")
    for _, _, _, _, sockaddr in records:
        address = ipaddress.ip_address(sockaddr[0])
        if (not address.is_global or address.is_multicast or address.is_reserved or address.is_loopback
                or getattr(address, "ipv4_mapped", None) or getattr(address, "sixtofour", None)
                or getattr(address, "teredo", None)
                or address.version == 6 and any(address in net for net in TRANSLATED_IPV6)):
            raise UnsafeSource("DNS resolved outside public unicast")
    return records


class PublicResolver(AbstractResolver):
    async def resolve(self, host, port=0, family=socket.AF_UNSPEC):
        source_url(f"http://{host}")
        # The connector uses these validated numeric addresses directly, retaining
        # the original hostname for HTTP Host and certificate verification.
        records = public_addresses(await asyncio.get_running_loop().getaddrinfo(
            host, port, family=family, type=socket.SOCK_STREAM))
        return [{"hostname": host, "host": addr[0], "port": port, "family": af,
                 "proto": proto, "flags": socket.AI_NUMERICHOST} for af, _, proto, _, addr in records]

    async def close(self):
        pass


def clean(text, maximum):
    return " ".join(re.sub(r"[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]", " ", str(text or "")).split())[:maximum]


def published(value):
    if isinstance(value, str) and re.match(r"^\d{4}-\d{2}-\d{2}(?:$|T)", value):
        try:
            return date.fromisoformat(value[:10]).isoformat()
        except ValueError:
            pass
    return None


def text_only(headers):
    kind = headers.get("Content-Type", "").split(";", 1)[0].lower().strip()
    if (kind not in TEXT_TYPES or headers.get("Content-Encoding", "identity").lower() != "identity"
            or "attachment" in headers.get("Content-Disposition", "").lower()
            or headers.get("Content-Length", "").isdigit() and int(headers["Content-Length"]) > MAX_BYTES):
        raise UnsafeSource("Source is not a bounded text document")
    return kind


def extract_page(data, kind):
    if kind == "text/plain":
        return "", clean(data.decode("utf8", errors="replace"), 16_000), None
    soup = BeautifulSoup(data, "html.parser")
    title = clean(soup.title.get_text(" ") if soup.title else "", 180)
    stamp = soup.find("meta", attrs={"property": "article:published_time"})
    date_value = published(stamp.get("content")) if stamp else None
    for tag in soup(["script", "style", "iframe", "object", "embed", "svg", "form", "noscript", "template", "nav", "footer", "header"]):
        tag.decompose()
    article = soup.find("article") or soup.find("main") or soup.body or soup
    return title, clean(article.get_text(" ", strip=True), 16_000), date_value


def web_reader():
    return aiohttp.ClientSession(
        connector=aiohttp.TCPConnector(resolver=PublicResolver(), use_dns_cache=False, limit=8),
        timeout=aiohttp.ClientTimeout(total=6, connect=3),
        trust_env=False, auto_decompress=False, cookie_jar=aiohttp.DummyCookieJar(),
        headers={"User-Agent": "MorphlyResearch/1.0", "Accept-Encoding": "identity",
                 "Accept": "text/html, text/plain"},
    )


async def read_web(client, url):
    url = source_url(url)
    async with asyncio.timeout(7):
        for _ in range(4):
            async with client.get(url, allow_redirects=False) as response:
                if response.status in REDIRECTS and response.headers.get("Location"):
                    url = source_url(urljoin(url, response.headers["Location"]))
                    continue
                response.raise_for_status()
                kind = text_only(response.headers)
                content = bytearray()
                async for part in response.content.iter_chunked(16_384):
                    content.extend(part)
                    if len(content) > MAX_BYTES:
                        raise UnsafeSource("Source exceeds the text size limit")
                return url, *extract_page(bytes(content), kind)
    raise UnsafeSource("Too many redirects")
