from mw_sdk import BaseModel, Config, Annotated, Literal, Ge, Le, Gt, Lt, MinLen, MaxLen, MultipleOf, connection_type, SecretConnection, BasicConnection, HmacConnection, AccountConnection, File, tables, files, boards, llm, decide, browser

import html
import re
import uuid
from datetime import timezone
from email.utils import parsedate_to_datetime
from xml.etree import ElementTree

import httpx

STORIES = "__TABLE_ID_news__"
FEEDS = [
  [
    "https://feeds.bbci.co.uk/news/world/rss.xml",
    "BBC News",
    "world"
  ],
  [
    "https://feeds.npr.org/1003/rss.xml",
    "NPR",
    "local"
  ],
  [
    "https://feeds.npr.org/1006/rss.xml",
    "NPR",
    "business"
  ],
  [
    "https://feeds.npr.org/1007/rss.xml",
    "NPR",
    "science"
  ]
]
PER_FEED = 8
KEPT = 120
SUMMARY = 240


class ReturnType(BaseModel):
    written: int
    feeds: int
    failed: list[str]


def _physical(prefix, id):
    return '"' + prefix + "_" + id.replace("-", "") + '"'


def _when(text):
    """An RSS date as ISO 8601 in UTC, or None."""
    try:
        return parsedate_to_datetime(text).astimezone(timezone.utc).isoformat()
    except Exception:
        return None


def _plain(text):
    """A description as one line of plain text: its tags and entities gone,
    cut at SUMMARY characters."""
    said = " ".join(html.unescape(re.sub(r"<[^>]*>", " ", text or "")).split())
    return said if len(said) <= SUMMARY else said[: SUMMARY - 1].rstrip() + "…"


def _stories(http, url):
    """A feed's newest items: (headline, summary, link, published)."""
    response = http.get(url)
    response.raise_for_status()
    root = ElementTree.fromstring(response.content)
    out = []
    for item in root.iter("item"):
        headline = " ".join((item.findtext("title") or "").split())
        link = (item.findtext("link") or "").strip()
        if headline and link:
            when = _when(item.findtext("pubDate") or "")
            out.append((headline, _plain(item.findtext("description")), link, when))
    out.sort(key=lambda s: s[3] or "", reverse=True)
    return out[:PER_FEED]


def run() -> ReturnType:
    headline, summary, section, source, link, published = [
        c["id"] for c in tables.columns(STORIES)
    ][:6]
    held = tables.sql(
        f"SELECT id, {_physical('c', link)} AS link, {_physical('c', published)} AS published, "
        f"{_physical('c', section)} AS section FROM {_physical('v', STORIES)}",
    )["rows"]
    seen = {row["cells"]["link"].get("v") for row in held}

    ops, failed, fetched = [], [], 0
    with httpx.Client(timeout=20, follow_redirects=True, headers={"User-Agent": "Mozilla/5.0"}) as http:
        for url, name, key in FEEDS:
            try:
                stories = _stories(http, url)
            except Exception:
                failed.append(url)
                continue
            fetched += 1
            for title, said, href, at in stories:
                if href in seen:
                    continue
                seen.add(href)
                values = {headline: title, section: "o_" + key, source: name, link: href}
                if said:
                    values[summary] = said
                if at:
                    values[published] = at
                ops.append({"op": "insert", "row": str(uuid.uuid4()), "values": values})
    if not fetched:
        raise RuntimeError("no feed answered: " + ", ".join(failed))

    # The newest KEPT stories stay and the older go. A newsletter is not the
    # fetch's to trim.
    news = [
        (row["cells"]["published"].get("v") or "", row.get("row"))
        for row in held
        if row["cells"]["section"].get("v") != "o_inbox"
    ]
    every = sorted(news + [(op["values"].get(published) or "", None) for op in ops], reverse=True)
    written = len(ops)
    ops += [{"op": "delete", "row": row} for _, row in every[KEPT:] if row is not None]
    if ops:
        tables.write(STORIES, ops)
    return ReturnType(written=written, feeds=fetched, failed=failed)
