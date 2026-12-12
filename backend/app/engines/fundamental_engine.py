"""Fundamental Analysis Engine — real financial metrics via Yahoo Finance (zero synthetic random data)."""
import logging
import math
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any, Dict, List, Optional

import yfinance as yf

from app.core.config import FUNDAMENTAL_TTL_SEC

logger = logging.getLogger(__name__)

_fund_cache: Dict[str, tuple[float, Dict[str, Any]]] = {}


def clear_fundamental_cache() -> None:
    _fund_cache.clear()


def _safe_num(val: Any, digits: int = 2) -> Optional[float]:
    try:
        if val is None:
            return None
        f = float(val)
        if math.isnan(f) or math.isinf(f):
            return None
        return round(f, digits)
    except Exception:
        return None


def _pct_from_ratio(val: Any) -> Optional[float]:
    f = _safe_num(val, 4)
    if f is None:
        return None
    # yfinance returns ratios as 0.184 (18.4%) or sometimes already scaled
    if -2.5 <= f <= 2.5:
        return round(f * 100.0, 2)
    return round(f, 2)


def _normalize_dividend_yield(val: Any) -> Optional[float]:
    f = _safe_num(val, 4)
    if f is None:
        return None
    # Newer yfinance returns 1.85 for 1.85%, older returned 0.0185
    if 0 < f < 0.20:
        return round(f * 100.0, 2)
    return round(f, 2)


def _normalize_de(val: Any) -> Optional[float]:
    f = _safe_num(val, 2)
    if f is None:
        return None
    # yfinance reports debtToEquity as percentage (e.g., 42.5 => 0.43x)
    return round(f / 100.0, 2) if f > 5.0 else round(f, 2)


def fetch_fundamental_profile(symbol: str, allow_network: bool = True) -> Dict[str, Any]:
    """Return cached or freshly fetched real fundamental profile for an NSE stock."""
    clean = symbol.upper().replace(".NS", "").strip()
    now = time.time()
    if clean in _fund_cache:
        ts, data = _fund_cache[clean]
        if (now - ts) < FUNDAMENTAL_TTL_SEC:
            return data

    if not allow_network:
        return _empty_profile("cached_miss")

    try:
        info = yf.Ticker(f"{clean}.NS").info or {}
        if not info or (info.get("marketCap") is None and info.get("trailingPE") is None and info.get("returnOnEquity") is None):
            return _empty_profile("unavailable")

        mcap_raw = _safe_num(info.get("marketCap"), 0)
        mcap_cr = round(mcap_raw / 1e7, 0) if mcap_raw else None
        pe = _safe_num(info.get("trailingPE") or info.get("forwardPE"), 2)
        pb = _safe_num(info.get("priceToBook"), 2)
        roe = _pct_from_ratio(info.get("returnOnEquity"))
        roa = _pct_from_ratio(info.get("returnOnAssets"))
        op_margin = _pct_from_ratio(info.get("operatingMargins"))
        de = _normalize_de(info.get("debtToEquity"))
        rev_growth = _pct_from_ratio(info.get("revenueGrowth"))
        earn_growth = _pct_from_ratio(info.get("earningsGrowth") or info.get("earningsQuarterlyGrowth"))
        eps = _safe_num(info.get("trailingEps"), 2)
        div_yield = _normalize_dividend_yield(info.get("dividendYield"))
        book_value = _safe_num(info.get("bookValue"), 2)
        promoter_pct = _pct_from_ratio(info.get("heldPercentInsiders"))
        inst_pct = _pct_from_ratio(info.get("heldPercentInstitutions"))

        score, reasons = _score_fundamentals(
            pe=pe, pb=pb, roe=roe, op_margin=op_margin,
            de=de, rev_growth=rev_growth, earn_growth=earn_growth, div_yield=div_yield,
        )
        grade = (
            "Strong" if score >= 75 else
            "Healthy" if score >= 55 else
            "Moderate" if score >= 38 else
            "Weak"
        )

        profile = {
            "fundamental_available": True,
            "market_cap_cr": mcap_cr,
            "pe_ratio": pe,
            "pb_ratio": pb,
            "roe_pct": roe,
            "roa_pct": roa,
            "op_margin_pct": op_margin,
            "debt_to_equity": de,
            "sales_growth_pct": rev_growth,
            "profit_growth_pct": earn_growth,
            "eps": eps,
            "dividend_yield_pct": div_yield,
            "book_value": book_value,
            "promoter_holding_pct": promoter_pct,
            "inst_holding_pct": inst_pct,
            "fundamental_score": score,
            "fundamental_grade": grade,
            "fundamental_reasons": reasons,
            "fundamental_source": "yfinance",
        }
        _fund_cache[clean] = (now, profile)
        return profile
    except Exception as exc:
        logger.debug("Fundamental fetch error for %s: %s", clean, exc)
        return _empty_profile("unavailable")


def enrich_fundamentals_batch(symbols: List[str], max_workers: int = 8) -> Dict[str, Dict[str, Any]]:
    """Fetch uncached fundamentals concurrently for the requested page of symbols."""
    out: Dict[str, Dict[str, Any]] = {}
    missing: List[str] = []
    now = time.time()

    for sym in symbols:
        clean = sym.upper().replace(".NS", "").strip()
        if clean in _fund_cache and (now - _fund_cache[clean][0]) < FUNDAMENTAL_TTL_SEC:
            out[clean] = _fund_cache[clean][1]
        else:
            missing.append(clean)

    if not missing:
        return out

    with ThreadPoolExecutor(max_workers=max_workers) as pool:
        futures = {pool.submit(fetch_fundamental_profile, sym, True): sym for sym in missing}
        for fut in as_completed(futures, timeout=18):
            sym = futures[fut]
            try:
                out[sym] = fut.result()
            except Exception:
                out[sym] = _empty_profile("timeout")
    return out


def _score_fundamentals(
    pe: Optional[float],
    pb: Optional[float],
    roe: Optional[float],
    op_margin: Optional[float],
    de: Optional[float],
    rev_growth: Optional[float],
    earn_growth: Optional[float],
    div_yield: Optional[float],
) -> tuple[int, List[str]]:
    score = 35.0
    reasons: List[str] = []

    if roe is not None:
        if roe >= 20:
            score += 18
            reasons.append(f"High ROE of {roe:.1f}% (>=20%)")
        elif roe >= 14:
            score += 12
            reasons.append(f"Solid ROE of {roe:.1f}%")
        elif roe < 6:
            score -= 10
            reasons.append(f"Low ROE ({roe:.1f}%)")

    if de is not None:
        if de <= 0.3:
            score += 12
            reasons.append(f"Low leverage (D/E {de:.2f})")
        elif de <= 0.8:
            score += 6
        elif de > 1.5:
            score -= 10
            reasons.append(f"Elevated debt (D/E {de:.2f})")

    if pe is not None and pe > 0:
        if pe <= 20:
            score += 12
            reasons.append(f"Reasonable valuation at P/E {pe:.1f}x")
        elif pe <= 35:
            score += 6
        elif pe > 65:
            score -= 8
            reasons.append(f"Rich valuation (P/E {pe:.1f}x)")

    if pb is not None and 0 < pb <= 4.0:
        score += 5

    if rev_growth is not None:
        if rev_growth >= 15:
            score += 10
            reasons.append(f"Strong revenue growth +{rev_growth:.1f}% YoY")
        elif rev_growth >= 8:
            score += 5
        elif rev_growth < 0:
            score -= 6

    if earn_growth is not None:
        if earn_growth >= 18:
            score += 10
            reasons.append(f"Earnings expansion +{earn_growth:.1f}% YoY")
        elif earn_growth >= 8:
            score += 5
        elif earn_growth < -10:
            score -= 8

    if op_margin is not None and op_margin >= 15:
        score += 5

    if div_yield is not None and div_yield >= 1.5:
        score += 3

    final_score = int(max(0, min(100, round(score))))
    return final_score, (reasons or ["Standard fundamental ratios within sector range"])


def _empty_profile(status: str) -> Dict[str, Any]:
    return {
        "fundamental_available": False,
        "market_cap_cr": None,
        "pe_ratio": None,
        "pb_ratio": None,
        "roe_pct": None,
        "roa_pct": None,
        "op_margin_pct": None,
        "debt_to_equity": None,
        "sales_growth_pct": None,
        "profit_growth_pct": None,
        "eps": None,
        "dividend_yield_pct": None,
        "book_value": None,
        "promoter_holding_pct": None,
        "inst_holding_pct": None,
        "fundamental_score": None,
        "fundamental_grade": "N/A",
        "fundamental_reasons": ["Fundamental statement fetch pending or unavailable"],
        "fundamental_source": status,
    }
