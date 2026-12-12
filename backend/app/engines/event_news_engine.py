"""Event & News Engine — live RSS/Yahoo Finance stock news + corporate events scoring."""
import json
import logging
import os
import time
import urllib.parse
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any, Dict, List, Optional

import httpx
import yfinance as yf

from app.core.config import DATA_DIR, NEWS_TTL_SEC

logger = logging.getLogger(__name__)

_news_cache: Dict[str, tuple[float, Dict[str, Any]]] = {}
_market_news_cache: Dict[str, tuple[float, List[Dict[str, Any]]]] = {}

POSITIVE_KEYWORDS = [
    "order", "contract", "bagged", "wins", "won", "surge", "jump", "profit",
    "growth", "beat", "record", "dividend", "bonus", "split", "buyback",
    "upgrade", "outperform", "buy rating", "approval", "launch", "expansion",
    "fii", "acquisition", "joint venture", "mou", "partnership", "award",
]
NEGATIVE_KEYWORDS = [
    "loss", "fall", "drop", "slump", "decline", "downgrade", "penalty",
    "fine", "probe", "raid", "sebi notice", "margin pressure", "miss",
    "cut", "delay", "default", "lawsuit", "warning", "sell rating", "weak",
]


def clear_event_cache() -> None:
    _news_cache.clear()
    _market_news_cache.clear()


def _load_seed_events() -> Dict[str, List[Dict[str, Any]]]:
    path = os.path.join(DATA_DIR, "events_seed.json")
    try:
        if os.path.exists(path):
            with open(path, "r", encoding="utf-8") as f:
                return json.load(f)
    except Exception:
        pass
    return {"latest_events": [], "upcoming_events": [], "stock_news": []}


_SEED_CACHE = _load_seed_events()


def _classify_headline(title: str) -> tuple[str, str, int]:
    """Classify financial headline into category, sentiment, and score delta."""
    low = (title or "").lower()
    if any(k in low for k in ["order", "contract", "bagged", "project", "epc"]):
        cat = "Work Order / Contract"
    elif any(k in low for k in ["q1", "q2", "q3", "q4", "results", "profit", "revenue", "earnings", "pat", "ebitda"]):
        cat = "Earnings / Results"
    elif any(k in low for k in ["dividend", "bonus", "split", "buyback", "board meeting", "agm"]):
        cat = "Corporate Action"
    elif any(k in low for k in ["fii", "dii", "stake", "block deal", "promoter", "mutual fund"]):
        cat = "Institutional Flow"
    elif any(k in low for k in ["rbi", "sebi", "govt", "policy", "penalty", "approval", "fda"]):
        cat = "Regulatory / Policy"
    else:
        cat = "Market News"

    pos_hits = sum(1 for k in POSITIVE_KEYWORDS if k in low)
    neg_hits = sum(1 for k in NEGATIVE_KEYWORDS if k in low)

    if pos_hits > neg_hits:
        return cat, "POSITIVE", min(25, 10 + pos_hits * 5)
    if neg_hits > pos_hits:
        return cat, "NEGATIVE", -min(25, 10 + neg_hits * 5)
    return cat, "NEUTRAL", 2


def _fetch_google_news_rss(query: str, limit: int = 5) -> List[Dict[str, Any]]:
    encoded = urllib.parse.quote_plus(query)
    url = f"https://news.google.com/rss/search?q={encoded}&hl=en-IN&gl=IN&ceid=IN:en"
    items: List[Dict[str, Any]] = []
    try:
        with httpx.Client(timeout=4.5, follow_redirects=True) as client:
            resp = client.get(url)
        if resp.status_code != 200:
            return items
        root = ET.fromstring(resp.text)
        for item in root.findall("./channel/item")[:limit]:
            title = (item.findtext("title") or "").strip()
            link = (item.findtext("link") or "").strip()
            pub_date = (item.findtext("pubDate") or "").strip()
            source_el = item.find("source")
            publisher = source_el.text.strip() if source_el is not None and source_el.text else "Google News"
            if not title:
                continue
            cat, sent, _ = _classify_headline(title)
            items.append({
                "headline": title,
                "category": cat,
                "sentiment": sent,
                "published_at": pub_date,
                "publisher": publisher,
                "url": link,
                "source": "live_rss",
            })
    except Exception as exc:
        logger.debug("Google RSS fetch skipped for '%s': %s", query, exc)
    return items


def _fetch_yfinance_news(symbol: str, limit: int = 5) -> List[Dict[str, Any]]:
    clean = symbol.upper().replace(".NS", "").strip()
    items: List[Dict[str, Any]] = []
    try:
        raw_news = yf.Ticker(f"{clean}.NS").news or []
        for entry in raw_news[:limit]:
            content = entry.get("content") if isinstance(entry.get("content"), dict) else entry
            title = (content.get("title") or entry.get("title") or "").strip()
            if not title:
                continue
            link = (
                (content.get("canonicalUrl") or {}).get("url")
                or entry.get("link")
                or ""
            )
            pub = content.get("pubDate") or entry.get("providerPublishTime") or ""
            publisher = (
                (content.get("provider") or {}).get("displayName")
                or entry.get("publisher")
                or "Yahoo Finance"
            )
            cat, sent, _ = _classify_headline(title)
            items.append({
                "headline": title,
                "category": cat,
                "sentiment": sent,
                "published_at": str(pub),
                "publisher": publisher,
                "url": link,
                "source": "yfinance_news",
            })
    except Exception as exc:
        logger.debug("yfinance news skipped for %s: %s", clean, exc)
    return items


def _seed_items_for_symbol(symbol: str) -> List[Dict[str, Any]]:
    clean = symbol.upper().replace(".NS", "").strip()
    out: List[Dict[str, Any]] = []
    for ev in _SEED_CACHE.get("latest_events", []):
        if ev.get("symbol", "").upper() == clean:
            out.append({
                "headline": ev.get("headline"),
                "category": ev.get("category", "Corporate Event"),
                "sentiment": "POSITIVE",
                "published_at": ev.get("time_period", "Recent"),
                "publisher": "Corporate Catalyst Archive",
                "url": "",
                "source": "curated_baseline",
                "details": ev.get("event_details"),
            })
    for nw in _SEED_CACHE.get("stock_news", []):
        if nw.get("symbol", "").upper() == clean:
            sent = str(nw.get("sentiment", "neutral")).upper()
            out.append({
                "headline": nw.get("headline"),
                "category": nw.get("news_type", "Stock News"),
                "sentiment": sent,
                "published_at": nw.get("time_period", "Recent"),
                "publisher": "Corporate News Archive",
                "url": "",
                "source": "curated_baseline",
                "details": nw.get("summary"),
            })
    return out


def fetch_stock_events_news(
    symbol: str,
    company_name: str = "",
    allow_network: bool = True,
) -> Dict[str, Any]:
    """Compute Event/News profile & 0–100 priority score for one symbol."""
    clean = symbol.upper().replace(".NS", "").strip()
    now = time.time()
    if clean in _news_cache:
        ts, data = _news_cache[clean]
        if (now - ts) < NEWS_TTL_SEC:
            return data

    articles: List[Dict[str, Any]] = []
    if allow_network:
        articles.extend(_fetch_yfinance_news(clean, limit=4))
        if len(articles) < 3:
            query = f'"{clean}" OR "{company_name}" NSE stock India' if company_name else f"{clean} NSE share news"
            articles.extend(_fetch_google_news_rss(query, limit=4))

    # Deduplicate headlines
    seen_titles: set = set()
    unique_articles: List[Dict[str, Any]] = []
    for a in articles:
        key = a["headline"].lower()[:70]
        if key not in seen_titles:
            seen_titles.add(key)
            unique_articles.append(a)

    # Fallback to baseline seed if live fetch produced nothing
    if not unique_articles:
        unique_articles = _seed_items_for_symbol(clean)

    # Score event priority (0-100)
    score = 50
    for art in unique_articles[:5]:
        _, _, delta = _classify_headline(art["headline"])
        score += delta
    if unique_articles and unique_articles[0]["source"] in ("live_rss", "yfinance_news"):
        score += 5  # recency bonus for active live coverage

    event_score = int(max(0, min(100, score)))
    top = unique_articles[0] if unique_articles else None

    if top:
        sentiment = top["sentiment"]
        category = top["category"]
        headline = top["headline"]
        published = top["published_at"]
    else:
        sentiment = "NEUTRAL"
        category = "No Major Catalyst"
        headline = f"No major breaking news for {clean} in latest feed"
        published = "—"
        event_score = 45

    profile = {
        "event_score": event_score,
        "event_sentiment": sentiment,
        "event_category": category,
        "latest_event_headline": headline,
        "latest_event_date": published,
        "news_count": len(unique_articles),
        "events_list": unique_articles,
    }
    _news_cache[clean] = (now, profile)
    return profile


def enrich_events_batch(items: List[Dict[str, Any]], max_workers: int = 8) -> Dict[str, Dict[str, Any]]:
    """Enrich visible/requested symbols with real news/event scores."""
    out: Dict[str, Dict[str, Any]] = {}
    missing: List[Dict[str, Any]] = []
    now = time.time()

    for m in items:
        clean = m["symbol"].upper()
        if clean in _news_cache and (now - _news_cache[clean][0]) < NEWS_TTL_SEC:
            out[clean] = _news_cache[clean][1]
        else:
            missing.append(m)

    if missing:
        with ThreadPoolExecutor(max_workers=max_workers) as pool:
            futs = {
                pool.submit(fetch_stock_events_news, m["symbol"], m.get("name", ""), True): m["symbol"]
                for m in missing
            }
            for fut in as_completed(futs, timeout=16):
                sym = futs[fut]
                try:
                    out[sym] = fut.result()
                except Exception:
                    out[sym] = fetch_stock_events_news(sym, "", allow_network=False)
    return out


def get_market_events_feed(universe_symbols: Optional[set] = None) -> List[Dict[str, Any]]:
    """Return aggregated live corporate & stock news feed filterable by universe."""
    now = time.time()
    if "feed" in _market_news_cache and (now - _market_news_cache["feed"][0]) < NEWS_TTL_SEC:
        feed = _market_news_cache["feed"][1]
    else:
        feed: List[Dict[str, Any]] = []
        # Pull general NSE India corporate earnings & work orders live RSS
        rss_queries = [
            "NSE stock results earnings work order India",
            "NSE F&O stocks breaking news corporate announcement",
        ]
        for q in rss_queries:
            for item in _fetch_google_news_rss(q, limit=10):
                feed.append({"symbol": None, **item})

        # Also include symbol-tagged cached items + baseline catalysts
        for ev in _SEED_CACHE.get("latest_events", []):
            feed.append({
                "symbol": ev.get("symbol"),
                "company_name": ev.get("company_name"),
                "sector": ev.get("sector"),
                "headline": ev.get("headline"),
                "category": ev.get("category"),
                "sentiment": "POSITIVE",
                "published_at": ev.get("time_period"),
                "publisher": "Corporate Events",
                "url": "",
                "source": "curated_baseline",
                "impact_score": ev.get("impact_score", 75),
                "details": ev.get("event_details"),
            })
        for nw in _SEED_CACHE.get("stock_news", []):
            feed.append({
                "symbol": nw.get("symbol"),
                "company_name": nw.get("company_name"),
                "sector": nw.get("sector"),
                "headline": nw.get("headline"),
                "category": nw.get("news_type"),
                "sentiment": str(nw.get("sentiment", "neutral")).upper(),
                "published_at": nw.get("time_period"),
                "publisher": "Earnings & News",
                "url": "",
                "source": "curated_baseline",
                "impact_score": 82 if str(nw.get("sentiment")).lower() == "positive" else 35,
                "details": nw.get("summary"),
            })
        _market_news_cache["feed"] = (now, feed)

    if universe_symbols is not None:
        return [
            item for item in feed
            if item.get("symbol") is None or item.get("symbol") in universe_symbols
        ]
    return feed
