"""Slim REST API Router: Health, Market, Dual-Universe Stocks, Stock 360 Detail, Events, Watchlist."""
from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from app.api.schemas import HealthResponse, WatchlistModifyRequest
from app.core.market_session import get_market_session_status
from app.core.universe import get_universe_counts
from app.engines.fundamental_engine import enrich_fundamentals_batch
from app.engines.event_news_engine import enrich_events_batch
from app.engines.price_feed import angel_client, get_market_indices, get_ohlcv_batch
from app.engines.technical_engine import compute_technical_profile
from app.engines.priority_sorter import compute_priority_score
from app.core.universe import get_stock_meta
from app.services.stock_aggregator import (
    clear_all_caches,
    get_events_for_universe,
    get_stock_360_detail,
    load_watchlist,
    query_stocks_list,
    save_watchlist,
)

router = APIRouter()


@router.get("/health", response_model=HealthResponse, tags=["system"])
async def health():
    return HealthResponse(
        status="ok",
        version="4.0.0",
        universes=get_universe_counts(),
        angel_one_configured=angel_client.configured,
        session=get_market_session_status(),
    )


@router.get("/market", tags=["market"])
async def market_overview():
    return get_market_indices()


@router.get("/stocks", tags=["stocks"])
async def list_stocks(
    universe: str = Query("futures", description="'futures' (F&O Shares) or 'all' (All NSE Shares)"),
    pillar: str = Query("all", description="'all' | 'technical' | 'fundamental' | 'events'"),
    preset: str = Query("balanced", description="'balanced' | 'technical_first' | 'fundamental_first' | 'event_driven'"),
    w_tech: Optional[int] = Query(None, ge=0, le=100),
    w_fund: Optional[int] = Query(None, ge=0, le=100),
    w_event: Optional[int] = Query(None, ge=0, le=100),
    sort: Optional[str] = Query("priority_score:desc,technical_score:desc,fundamental_score:desc"),
    cap: Optional[str] = Query("ALL"),
    sector: Optional[str] = Query("ALL"),
    signal: Optional[str] = Query("ALL"),
    sentiment: Optional[str] = Query("ALL"),
    search: Optional[str] = Query(None),
    min_priority: Optional[float] = Query(None, ge=0, le=100),
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=250),
    enrich: bool = Query(True),
):
    return query_stocks_list(
        universe=universe,
        pillar=pillar,
        preset=preset,
        w_tech=w_tech,
        w_fund=w_fund,
        w_event=w_event,
        sort=sort,
        cap=cap,
        sector=sector,
        signal=signal,
        sentiment=sentiment,
        search=search,
        min_priority=min_priority,
        page=page,
        limit=limit,
        enrich=enrich,
    )


@router.get("/stocks/{symbol}", tags=["stocks"])
async def stock_detail(
    symbol: str,
    preset: str = Query("balanced"),
    w_tech: Optional[int] = Query(None, ge=0, le=100),
    w_fund: Optional[int] = Query(None, ge=0, le=100),
    w_event: Optional[int] = Query(None, ge=0, le=100),
):
    if not symbol or not symbol.strip():
        raise HTTPException(status_code=400, detail="Symbol is required")
    return get_stock_360_detail(
        symbol=symbol,
        preset=preset,
        w_tech=w_tech,
        w_fund=w_fund,
        w_event=w_event,
    )


@router.get("/events", tags=["events"])
async def events_feed(
    universe: str = Query("all", description="'futures' | 'all'"),
    category: Optional[str] = Query("ALL"),
    sentiment: Optional[str] = Query("ALL"),
    search: Optional[str] = Query(None),
):
    return get_events_for_universe(
        universe=universe,
        category=category,
        sentiment=sentiment,
        search=search,
    )


@router.get("/watchlist", tags=["watchlist"])
async def get_watchlist(preset: str = Query("balanced")):
    syms = load_watchlist()
    metas = [get_stock_meta(s) for s in syms]
    ohlcv = get_ohlcv_batch(syms, period="6mo") if syms else {}
    fund_map = enrich_fundamentals_batch(syms) if syms else {}
    ev_map = enrich_events_batch(metas) if metas else {}

    stocks = []
    for meta in metas:
        s = meta["symbol"]
        tech = compute_technical_profile(s, ohlcv.get(s), meta)
        fund = fund_map.get(s, {})
        ev = ev_map.get(s, {})
        p_score = compute_priority_score(
            tech.get("technical_score"),
            fund.get("fundamental_score"),
            ev.get("event_score"),
            preset=preset,
        )
        stocks.append({
            **meta,
            **tech,
            **fund,
            **{k: v for k, v in ev.items() if k != "events_list"},
            "priority_score": p_score,
        })
    stocks.sort(key=lambda x: x.get("priority_score") or 0, reverse=True)
    return {"symbols": syms, "stocks": stocks}


@router.post("/watchlist", tags=["watchlist"])
async def add_watchlist(req: WatchlistModifyRequest):
    sym = req.symbol.upper().strip()
    if not sym:
        raise HTTPException(status_code=400, detail="Symbol required")
    syms = load_watchlist()
    if sym not in syms:
        syms.append(sym)
    updated = save_watchlist(syms)
    return {"symbols": updated}


@router.delete("/watchlist/{symbol}", tags=["watchlist"])
async def remove_watchlist(symbol: str):
    sym = symbol.upper().strip()
    syms = [s for s in load_watchlist() if s != sym]
    updated = save_watchlist(syms)
    return {"symbols": updated}


@router.post("/cache/refresh", tags=["system"])
async def refresh_cache():
    clear_all_caches()
    return {"status": "cleared"}
