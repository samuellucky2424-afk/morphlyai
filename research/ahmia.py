"""Search a self-hosted Ahmia Elasticsearch index. No public search page is used."""
import json
import os
from pathlib import Path
from urllib.parse import urlsplit

import httpx

from safety import clean, published, source_url

INDEX = "morphly-ahmia-tor"
SEED_FILE = Path(__file__).with_name("onion-sources.json")


def index_auth():
    username = os.getenv("ELASTICSEARCH_USERNAME", "")
    password = os.getenv("ELASTICSEARCH_PASSWORD", "")
    if bool(username) != bool(password):
        raise ValueError("Set both Elasticsearch authentication variables.")
    return httpx.BasicAuth(username, password) if username else None


def onion_sources():
    path = Path(os.getenv("ONION_SOURCES_FILE", SEED_FILE))
    values = json.loads(path.read_text(encoding="utf-8"))
    hosts = {urlsplit(value).hostname for value in values}
    return {source_url(value, hosts) for value in values}


def index_options():
    path = Path(os.getenv("AHMIA_MAPPING", "/opt/ahmia-index/mappings_tor.json"))
    mapping = json.loads(path.read_text(encoding="utf-8"))
    mapping["settings"]["index"]["refresh_interval"] = "10s"
    mapping["mappings"]["properties"]["published_at"] = {"type": "date", "format": "strict_date"}
    return mapping


async def search_index(client, origin, query, limit, hosts, auth=None):
    response = await client.post(f"{origin}/{INDEX}/_search", auth=auth, json={
        "size": limit * 2,
        "timeout": "3s",
        "_source": ["title", "url", "meta", "content", "updated_on", "published_at"],
        "query": {"bool": {
            "must": [{"multi_match": {"query": query, "fields": ["title^4", "h1^2", "meta^2", "content", "content.english"]}}],
            "filter": [{"terms": {"domain": sorted(hosts)}}],
            "must_not": [{"term": {"is_banned": True}}],
        }},
    })
    response.raise_for_status()
    response_data = response.json()
    if response_data.get("timed_out"):
        raise TimeoutError("Onion index timed out")
    for match in response_data.get("hits", {}).get("hits", []):
        try:
            item = match["_source"]
            yield {
                "url": source_url(item["url"], hosts),
                "title": clean(item.get("title"), 180),
                "text": clean(item.get("content") or item.get("meta"), 2400),
                "retrieved_at": item.get("updated_on"),
                "published_at": published(item.get("published_at")),
                "provider": "ahmia",
                "evidence": "indexed_text",
            }
        except (TypeError, ValueError, KeyError):
            continue
