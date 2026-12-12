"""Backend unit and FastAPI endpoint tests for Stock AI 4.0."""
import pandas as pd
import numpy as np
from fastapi.testclient import TestClient

from app.main import app
from app.core.universe import get_universe, get_universe_counts
from app.engines.priority_sorter import apply_multi_sort, compute_priority_score, parse_multi_sort
from app.engines.technical_engine import compute_technical_profile

client = TestClient(app)


def test_dual_universe_counts():
    counts = get_universe_counts()
    assert counts["futures"] >= 200
    assert counts["all"] > counts["futures"]
    futures = get_universe("futures")
    assert all(item["fo_eligible"] is True for item in futures)
    assert all(item["lot_size"] and item["lot_size"] > 0 for item in futures)


def test_priority_score_and_multi_sort():
    p_bal = compute_priority_score(80, 60, 40, preset="balanced")
    p_evt = compute_priority_score(80, 60, 40, preset="event_driven")
    assert p_bal == 63.0
    assert p_evt == 54.0

    rows = [
        {"symbol": "AAA", "priority_score": 80, "technical_score": 70, "roe_pct": 12.0},
        {"symbol": "BBB", "priority_score": 80, "technical_score": 90, "roe_pct": 10.0},
        {"symbol": "CCC", "priority_score": 90, "technical_score": 50, "roe_pct": None},
        {"symbol": "DDD", "priority_score": None, "technical_score": 99, "roe_pct": 25.0},
    ]
    spec = parse_multi_sort("priority_score:desc,technical_score:desc")
    sorted_rows = apply_multi_sort(rows, spec)
    assert [r["symbol"] for r in sorted_rows] == ["CCC", "BBB", "AAA", "DDD"]


def test_technical_engine_real_ohlcv_math():
    dates = pd.date_range("2026-06-01", periods=90, freq="B")
    close = np.linspace(100, 150, 90)
    df = pd.DataFrame({
        "Open": close - 1,
        "High": close + 2,
        "Low": close - 2,
        "Close": close,
        "Volume": np.full(90, 500000.0),
    }, index=dates)
    meta = {"symbol": "TATASTEEL", "fo_eligible": True, "lot_size": 2750}
    res = compute_technical_profile("TATASTEEL", df, meta)
    assert res["price_available"] is True
    assert res["current_price"] == 150.0
    assert res["technical_score"] is not None and res["technical_score"] >= 60
    assert res["future_price"] is not None
    assert res["est_margin"] is not None


def test_api_endpoints_futures_all_and_detail(monkeypatch):
    # Stub batch & single network fetchers for deterministic offline CI speed
    dates = pd.date_range("2026-08-01", periods=60, freq="B")
    sample_df = pd.DataFrame({
        "Open": np.linspace(200, 230, 60),
        "High": np.linspace(204, 235, 60),
        "Low": np.linspace(198, 228, 60),
        "Close": np.linspace(201, 233, 60),
        "Volume": np.full(60, 1000000.0),
    }, index=dates)

    monkeypatch.setattr("app.services.stock_aggregator.get_ohlcv_batch", lambda syms, period="6mo": {s: sample_df for s in syms})
    monkeypatch.setattr("app.services.stock_aggregator.get_ohlcv_single", lambda sym, period="6mo": sample_df)
    monkeypatch.setattr("app.services.stock_aggregator.enrich_fundamentals_batch", lambda syms: {
        s: {"fundamental_available": True, "pe_ratio": 18.5, "pb_ratio": 2.4, "roe_pct": 19.2, "debt_to_equity": 0.25, "sales_growth_pct": 16.0, "profit_growth_pct": 21.0, "market_cap_cr": 150000, "fundamental_score": 82, "fundamental_grade": "Strong", "fundamental_reasons": ["High ROE"], "fundamental_source": "test"}
        for s in syms
    })
    monkeypatch.setattr("app.services.stock_aggregator.fetch_fundamental_profile", lambda sym, allow_network=True: {
        "fundamental_available": True, "pe_ratio": 18.5, "pb_ratio": 2.4, "roe_pct": 19.2, "debt_to_equity": 0.25, "sales_growth_pct": 16.0, "profit_growth_pct": 21.0, "market_cap_cr": 150000, "fundamental_score": 82, "fundamental_grade": "Strong", "fundamental_reasons": ["High ROE"], "fundamental_source": "test"
    })
    monkeypatch.setattr("app.services.stock_aggregator.enrich_events_batch", lambda items: {
        m["symbol"]: {"event_score": 76, "event_sentiment": "POSITIVE", "event_category": "Earnings / Results", "latest_event_headline": "Strong quarterly profit growth", "latest_event_date": "Today", "news_count": 2}
        for m in items
    })
    monkeypatch.setattr("app.services.stock_aggregator.fetch_stock_events_news", lambda sym, name="", allow_network=True: {
        "event_score": 76, "event_sentiment": "POSITIVE", "event_category": "Earnings / Results", "latest_event_headline": "Strong quarterly profit growth", "latest_event_date": "Today", "news_count": 2,
        "events_list": [{"headline": "Strong quarterly profit growth", "category": "Earnings / Results", "sentiment": "POSITIVE", "published_at": "Today", "publisher": "NSE", "url": "", "source": "test"}]
    })
    monkeypatch.setattr("app.services.stock_aggregator.get_market_indices", lambda: {"nifty_price": 25000.0, "nifty_change_pct": 0.5, "vix": 14.5, "vix_safe": True, "market_trend": "bullish"})
    monkeypatch.setattr("app.api.routes.get_market_indices", lambda: {"nifty_price": 25000.0, "nifty_change_pct": 0.5, "vix": 14.5, "vix_safe": True, "market_trend": "bullish"})

    r_health = client.get("/api/health")
    assert r_health.status_code == 200
    assert r_health.json()["status"] == "ok"

    r_fut = client.get("/api/stocks?universe=futures&sort=total_points:desc,technical_score:desc&limit=10")
    assert r_fut.status_code == 200
    j_fut = r_fut.json()
    assert j_fut["universe"] == "futures"
    assert len(j_fut["stocks"]) == 10
    assert j_fut["stocks"][0]["fo_eligible"] is True
    assert j_fut["stocks"][0]["priority_score"] is not None
    assert j_fut["stocks"][0]["total_points"] is not None
    assert j_fut["stocks"][0]["total_points"] <= 300

    r_all = client.get("/api/stocks?universe=all&limit=10")
    assert r_all.status_code == 200
    assert r_all.json()["universe"] == "all"
    assert r_all.json()["total_universe"] > j_fut["total_universe"]

    r_det = client.get("/api/stocks/TATASTEEL")
    assert r_det.status_code == 200
    j_det = r_det.json()
    assert j_det["meta"]["symbol"] == "TATASTEEL"
    assert j_det["technical"]["technical_score"] is not None
    assert j_det["technical"]["future_price"] is not None
    assert j_det["technical"]["lot_value"] is not None
    assert j_det["technical"]["est_margin"] is not None
    assert j_det["fundamental"]["fundamental_score"] == 82
    assert j_det["fundamental"]["pe_ratio"] == 18.5
    assert j_det["fundamental"]["roe_pct"] == 19.2
    assert j_det["events_news"]["event_score"] == 76
    assert len(j_det["events_news"]["events_list"]) >= 1
    assert len(j_det["candles"]) == 60

    r_mkt = client.get("/api/market")
    assert r_mkt.status_code == 200
    assert r_mkt.json()["nifty_price"] == 25000.0

    r_evt = client.get("/api/events?universe=futures")
    assert r_evt.status_code == 200
    assert r_evt.json()["universe"] == "futures"
    assert r_evt.json()["total"] >= 1


def test_watchlist_and_root_entrypoint(monkeypatch, tmp_path):
    wl_file = tmp_path / "watchlist.json"
    monkeypatch.setattr("app.services.stock_aggregator.WATCHLIST_PATH", str(wl_file))
    monkeypatch.setattr("app.api.routes.get_ohlcv_batch", lambda syms, period="6mo": {})
    monkeypatch.setattr("app.api.routes.enrich_fundamentals_batch", lambda syms: {})
    monkeypatch.setattr("app.api.routes.enrich_events_batch", lambda items: {})

    r_add = client.post("/api/watchlist", json={"symbol": "INFY"})
    assert r_add.status_code == 200
    assert "INFY" in r_add.json()["symbols"]

    r_get = client.get("/api/watchlist")
    assert r_get.status_code == 200
    assert any(s["symbol"] == "INFY" for s in r_get.json()["stocks"])

    r_del = client.delete("/api/watchlist/INFY")
    assert r_del.status_code == 200
    assert "INFY" not in r_del.json()["symbols"]

