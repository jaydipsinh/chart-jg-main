"""Unified Stock Aggregator — merges Technical, Fundamental, and Event/News engines."""
import json
import os
import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from app.core.config import DATA_DIR
from app.core.universe import get_stock_meta, get_universe, get_universe_counts
from app.engines.event_news_engine import (
    clear_event_cache,
    enrich_events_batch,
    fetch_stock_events_news,
    get_market_events_feed,
)
from app.engines.fundamental_engine import (
    clear_fundamental_cache,
    enrich_fundamentals_batch,
    fetch_fundamental_profile,
)
from app.engines.price_feed import (
    angel_client,
    clear_price_cache,
    get_market_indices,
    get_ohlcv_batch,
    get_ohlcv_single,
)
from app.engines.priority_sorter import (
    apply_multi_sort,
    compute_priority_score,
    compute_total_points_300,
    parse_multi_sort,
)
from app.engines.technical_engine import compute_technical_profile

WATCHLIST_PATH = os.path.join(DATA_DIR, "watchlist.json")


def clear_all_caches() -> None:
    clear_price_cache()
    clear_fundamental_cache()
    clear_event_cache()


def _matches_filters(
    meta: Dict[str, Any],
    cap: Optional[str],
    sector: Optional[str],
    search: Optional[str],
) -> bool:
    if sector and sector.upper() != "ALL":
        if meta["sector"].lower() != sector.lower():
            return False
    if cap and cap.upper() != "ALL":
        c = cap.upper()
        mc = meta["cap_category"].upper()
        if "LARGE" in c and mc != "LARGE CAP":
            return False
        if "MID" in c and mc != "MID CAP":
            return False
        if "SMALL" in c and mc != "SMALL CAP":
            return False
    if search and search.strip():
        q = search.strip().lower()
        clean_q = re.sub(r"[^a-z0-9]", "", q)
        sym = meta["symbol"].lower()
        nm = meta["name"].lower()
        sec = meta["sector"].lower()
        if q not in sym and clean_q not in re.sub(r"[^a-z0-9]", "", sym) and q not in nm and q not in sec:
            return False
    return True


def query_stocks_list(
    universe: str = "futures",
    pillar: str = "all",
    preset: str = "balanced",
    w_tech: Optional[int] = None,
    w_fund: Optional[int] = None,
    w_event: Optional[int] = None,
    sort: Optional[str] = None,
    cap: Optional[str] = "ALL",
    sector: Optional[str] = "ALL",
    signal: Optional[str] = "ALL",
    sentiment: Optional[str] = "ALL",
    search: Optional[str] = None,
    min_priority: Optional[float] = None,
    page: int = 1,
    limit: int = 50,
    enrich: bool = True,
) -> Dict[str, Any]:
    """Query Option 1 ('futures') or Option 2 ('all') with 3-pillar scores & multi-sort."""
    universe_norm = "futures" if str(universe).lower().strip() in ("futures", "fno", "fo", "1") else "all"
    base_list = get_universe(universe_norm)
    filtered_meta = [m for m in base_list if _matches_filters(m, cap, sector, search)]
    total_universe_matched = len(filtered_meta)

    # Cap live OHLCV scan batch size for 'all' universe when unfiltered so API stays fast
    scan_cap = len(filtered_meta) if universe_norm == "futures" or (search and search.strip()) else min(len(filtered_meta), 150)
    scan_meta = filtered_meta[:scan_cap]
    scan_symbols = [m["symbol"] for m in scan_meta]

    # Step 1: Batch OHLCV for technical metrics
    ohlcv_map = get_ohlcv_batch(scan_symbols, period="6mo") if scan_symbols else {}

    # Step 2: Enrich fundamentals & events for top/visible slice (cached thereafter)
    enrich_slice_meta = scan_meta[: min(len(scan_meta), max(limit, 40))] if enrich else []
    enrich_syms = [m["symbol"] for m in enrich_slice_meta]
    fund_map = enrich_fundamentals_batch(enrich_syms) if enrich_syms else {}
    event_map = enrich_events_batch(enrich_slice_meta) if enrich_syms else {}

    rows: List[Dict[str, Any]] = []
    for meta in filtered_meta:
        sym = meta["symbol"]
        df = ohlcv_map.get(sym)
        tech = compute_technical_profile(sym, df, meta)
        fund = fund_map.get(sym) or fetch_fundamental_profile(sym, allow_network=False)
        ev = event_map.get(sym) or fetch_stock_events_news(sym, meta["name"], allow_network=False)

        priority_score = compute_priority_score(
            tech_score=tech.get("technical_score"),
            fund_score=fund.get("fundamental_score"),
            event_score=ev.get("event_score"),
            preset=preset,
            w_tech=w_tech,
            w_fund=w_fund,
            w_event=w_event,
        )
        total_points = compute_total_points_300(
            tech_score=tech.get("technical_score"),
            fund_score=fund.get("fundamental_score"),
            event_score=ev.get("event_score"),
        )

        merged = {
            **meta,
            **{k: v for k, v in tech.items() if k != "technical_reasons"},
            "technical_reasons": tech.get("technical_reasons", []),
            **{k: v for k, v in fund.items() if k != "fundamental_reasons"},
            "fundamental_reasons": fund.get("fundamental_reasons", []),
            "event_score": ev.get("event_score"),
            "event_sentiment": ev.get("event_sentiment"),
            "event_category": ev.get("event_category"),
            "latest_event_headline": ev.get("latest_event_headline"),
            "latest_event_date": ev.get("latest_event_date"),
            "news_count": ev.get("news_count", 0),
            "priority_score": priority_score,
            "total_points": total_points,
        }

        if signal and signal.upper() != "ALL":
            if (merged.get("signal") or "").upper() != signal.upper():
                continue
        if sentiment and sentiment.upper() != "ALL":
            if (merged.get("event_sentiment") or "").upper() != sentiment.upper():
                continue
        if min_priority is not None:
            ps = merged.get("priority_score")
            if ps is None or ps < min_priority:
                continue

        rows.append(merged)

    sort_spec = parse_multi_sort(sort)
    sorted_rows = apply_multi_sort(rows, sort_spec)

    safe_limit = max(1, min(limit, 250))
    total_filtered = len(sorted_rows)
    total_pages = max(1, (total_filtered + safe_limit - 1) // safe_limit)
    safe_page = max(1, min(page, total_pages))
    start = (safe_page - 1) * safe_limit
    page_rows = sorted_rows[start : start + safe_limit]

    # Ensure current paginated page rows have full 3-pillar enrichment if user jumped to page > 1
    if enrich and page_rows:
        missing_page_meta = [
            {"symbol": r["symbol"], "name": r["name"]}
            for r in page_rows
            if not r.get("fundamental_available")
        ]
        if missing_page_meta:
            extra_fund = enrich_fundamentals_batch([m["symbol"] for m in missing_page_meta[:25]])
            extra_ev = enrich_events_batch(missing_page_meta[:25])
            extra_ohlcv = get_ohlcv_batch([m["symbol"] for m in missing_page_meta if m["symbol"] not in ohlcv_map][:25], period="6mo")
            for row in page_rows:
                sym = row["symbol"]
                if sym in extra_ohlcv:
                    t2 = compute_technical_profile(sym, extra_ohlcv[sym], row)
                    row.update(t2)
                if sym in extra_fund:
                    row.update(extra_fund[sym])
                if sym in extra_ev:
                    e2 = extra_ev[sym]
                    row["event_score"] = e2["event_score"]
                    row["event_sentiment"] = e2["event_sentiment"]
                    row["event_category"] = e2["event_category"]
                    row["latest_event_headline"] = e2["latest_event_headline"]
                    row["latest_event_date"] = e2["latest_event_date"]
                    row["news_count"] = e2["news_count"]
                row["priority_score"] = compute_priority_score(
                    row.get("technical_score"),
                    row.get("fundamental_score"),
                    row.get("event_score"),
                    preset=preset,
                    w_tech=w_tech,
                    w_fund=w_fund,
                    w_event=w_event,
                )
                row["total_points"] = compute_total_points_300(
                    row.get("technical_score"),
                    row.get("fundamental_score"),
                    row.get("event_score"),
                )

    sectors = sorted({m["sector"] for m in base_list if m.get("sector")})
    return {
        "universe": universe_norm,
        "pillar": pillar,
        "preset": preset,
        "sort": [{"field": f, "dir": "desc" if d else "asc"} for f, d in sort_spec],
        "page": safe_page,
        "limit": safe_limit,
        "total": total_filtered,
        "total_universe": total_universe_matched,
        "total_pages": total_pages,
        "universe_counts": get_universe_counts(),
        "sectors": sectors,
        "stocks": page_rows,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


def get_stock_360_detail(
    symbol: str,
    preset: str = "balanced",
    w_tech: Optional[int] = None,
    w_fund: Optional[int] = None,
    w_event: Optional[int] = None,
) -> Dict[str, Any]:
    """Full Stock 360 Detail payload: Technical + Candles + Fundamental + Event/News + Priority."""
    meta = get_stock_meta(symbol)
    sym = meta["symbol"]

    df = get_ohlcv_single(sym, period="6mo")
    live_ltp = angel_client.get_ltp(sym) if angel_client.configured else None

    technical = compute_technical_profile(sym, df, meta, live_ltp=live_ltp)
    fundamental = fetch_fundamental_profile(sym, allow_network=True)
    events_news = fetch_stock_events_news(sym, meta["name"], allow_network=True)

    priority_score = compute_priority_score(
        tech_score=technical.get("technical_score"),
        fund_score=fundamental.get("fundamental_score"),
        event_score=events_news.get("event_score"),
        preset=preset,
        w_tech=w_tech,
        w_fund=w_fund,
        w_event=w_event,
    )
    total_points = compute_total_points_300(
        tech_score=technical.get("technical_score"),
        fund_score=fundamental.get("fundamental_score"),
        event_score=events_news.get("event_score"),
    )

    candles: List[Dict[str, Any]] = []
    if df is not None and not df.empty:
        tail_df = df.tail(90)
        for idx, row in tail_df.iterrows():
            date_str = idx.strftime("%Y-%m-%d") if hasattr(idx, "strftime") else str(idx)[:10]
            candles.append({
                "date": date_str,
                "open": round(float(row.get("Open", row["Close"])), 2),
                "high": round(float(row.get("High", row["Close"])), 2),
                "low": round(float(row.get("Low", row["Close"])), 2),
                "close": round(float(row["Close"]), 2),
                "volume": int(row.get("Volume", 0) or 0),
            })

    return {
        "meta": meta,
        "priority_score": priority_score,
        "total_points": total_points,
        "preset": preset,
        "technical": technical,
        "fundamental": fundamental,
        "events_news": events_news,
        "candles": candles,
        "market_overview": get_market_indices(),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


def load_watchlist() -> List[str]:
    try:
        if os.path.exists(WATCHLIST_PATH):
            with open(WATCHLIST_PATH, "r", encoding="utf-8") as f:
                data = json.load(f)
            if isinstance(data, list):
                return [str(s).upper() for s in data]
    except Exception:
        pass
    return ["RELIANCE", "TCS", "HDFCBANK", "TATASTEEL", "LT"]


def save_watchlist(symbols: List[str]) -> List[str]:
    os.makedirs(DATA_DIR, exist_ok=True)
    clean = sorted({s.upper().strip() for s in symbols if s and s.strip()})
    with open(WATCHLIST_PATH, "w", encoding="utf-8") as f:
        json.dump(clean, f, indent=2)
    return clean


def get_events_for_universe(universe: str = "all", category: Optional[str] = None, sentiment: Optional[str] = None, search: Optional[str] = None) -> Dict[str, Any]:
    universe_norm = "futures" if str(universe).lower().strip() in ("futures", "fno", "fo", "1") else "all"
    uni_items = get_universe(universe_norm)
    uni_syms = {m["symbol"] for m in uni_items}
    items = get_market_events_feed(uni_syms if universe_norm == "futures" else None)

    if category and category.upper() != "ALL":
        items = [i for i in items if category.lower() in (i.get("category") or "").lower()]
    if sentiment and sentiment.upper() != "ALL":
        items = [i for i in items if (i.get("sentiment") or "").upper() == sentiment.upper()]
    if search and search.strip():
        q = search.strip().lower()
        items = [
            i for i in items
            if q in (i.get("symbol") or "").lower()
            or q in (i.get("headline") or "").lower()
            or q in (i.get("company_name") or "").lower()
        ]

    return {
        "universe": universe_norm,
        "total": len(items),
        "events": items,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
