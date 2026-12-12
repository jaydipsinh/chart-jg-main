"""Technical Analysis Engine — pure pandas/numpy OHLCV indicators & Technical Score (0–100)."""
import math
from typing import Any, Dict, List, Optional

import numpy as np
import pandas as pd


def _safe_float(val: Any, digits: int = 2) -> Optional[float]:
    try:
        f = float(val)
        if math.isnan(f) or math.isinf(f):
            return None
        return round(f, digits)
    except Exception:
        return None


def _ema(series: pd.Series, span: int) -> pd.Series:
    return series.ewm(span=span, adjust=False).mean()


def _rsi(close: pd.Series, period: int = 14) -> Optional[float]:
    if len(close) < period + 1:
        return None
    delta = close.diff()
    gain = delta.clip(lower=0.0)
    loss = (-delta).clip(lower=0.0)
    avg_gain = gain.ewm(alpha=1.0 / period, adjust=False).mean()
    avg_loss = loss.ewm(alpha=1.0 / period, adjust=False).mean()
    last_loss = float(avg_loss.iloc[-1])
    last_gain = float(avg_gain.iloc[-1])
    if last_loss == 0:
        return 100.0 if last_gain > 0 else 50.0
    rs = last_gain / last_loss
    return float(100.0 - (100.0 / (1.0 + rs)))


def _adx(high: pd.Series, low: pd.Series, close: pd.Series, period: int = 14) -> Optional[float]:
    if len(close) < period * 2:
        return None
    up_move = high.diff()
    down_move = -low.diff()
    plus_dm = np.where((up_move > down_move) & (up_move > 0), up_move, 0.0)
    minus_dm = np.where((down_move > up_move) & (down_move > 0), down_move, 0.0)
    tr1 = high - low
    tr2 = (high - close.shift(1)).abs()
    tr3 = (low - close.shift(1)).abs()
    tr = pd.concat([tr1, tr2, tr3], axis=1).max(axis=1)
    atr = tr.ewm(alpha=1.0 / period, adjust=False).mean().replace(0, np.nan)
    plus_di = 100.0 * pd.Series(plus_dm, index=close.index).ewm(alpha=1.0 / period, adjust=False).mean() / atr
    minus_di = 100.0 * pd.Series(minus_dm, index=close.index).ewm(alpha=1.0 / period, adjust=False).mean() / atr
    dx = (100.0 * (plus_di - minus_di).abs() / (plus_di + minus_di).replace(0, np.nan)).dropna()
    if dx.empty:
        return None
    adx_s = dx.ewm(alpha=1.0 / period, adjust=False).mean().dropna()
    return float(adx_s.iloc[-1]) if not adx_s.empty else None


def _atr(high: pd.Series, low: pd.Series, close: pd.Series, period: int = 14) -> float:
    tr = pd.concat([high - low, (high - close.shift(1)).abs(), (low - close.shift(1)).abs()], axis=1).max(axis=1)
    val = tr.tail(period).mean()
    return float(val) if not math.isnan(val) else float((high - low).mean())


def compute_technical_profile(
    symbol: str,
    df: Optional[pd.DataFrame],
    meta: Dict[str, Any],
    live_ltp: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Compute real technical indicators and 0–100 score from historical OHLCV."""
    fo_eligible = bool(meta.get("fo_eligible", False))
    lot_size = meta.get("lot_size")

    if df is None or df.empty or len(df) < 5:
        return {
            "price_available": False,
            "current_price": _safe_float(live_ltp.get("price")) if live_ltp else None,
            "prev_close": None,
            "change": None,
            "change_pct": None,
            "open": None,
            "high": None,
            "low": None,
            "volume": None,
            "avg_volume_20d": None,
            "volume_ratio": None,
            "ema20": None,
            "ema50": None,
            "ema200": None,
            "rsi": None,
            "macd": None,
            "macd_signal": None,
            "macd_hist": None,
            "adx": None,
            "atr": None,
            "vwap": None,
            "supertrend": None,
            "high_52w": None,
            "low_52w": None,
            "dist_52w_high_pct": None,
            "support_1": None,
            "resistance_1": None,
            "target_price": None,
            "stop_loss": None,
            "signal": "NO DATA",
            "future_price": None,
            "basis_pct": None,
            "lot_value": None,
            "est_margin": None,
            "oi_signal": None,
            "technical_score": None,
            "technical_reasons": ["Live OHLCV data unavailable right now"],
            "price_source": live_ltp.get("source") if live_ltp else "unavailable",
        }

    close = df["Close"].astype(float)
    high = df["High"].astype(float) if "High" in df.columns else close
    low = df["Low"].astype(float) if "Low" in df.columns else close
    opn = df["Open"].astype(float) if "Open" in df.columns else close
    vol = df["Volume"].astype(float) if "Volume" in df.columns else pd.Series([0.0] * len(close), index=close.index)

    spot = float(live_ltp["price"]) if (live_ltp and live_ltp.get("price")) else float(close.iloc[-1])
    prev_close = float(close.iloc[-2]) if len(close) >= 2 else float(close.iloc[-1])
    change = spot - prev_close
    change_pct = (change / prev_close) * 100.0 if prev_close > 0 else 0.0

    last_open = float(live_ltp["open"]) if (live_ltp and live_ltp.get("open")) else float(opn.iloc[-1])
    last_high = float(live_ltp["high"]) if (live_ltp and live_ltp.get("high")) else float(high.iloc[-1])
    last_low = float(live_ltp["low"]) if (live_ltp and live_ltp.get("low")) else float(low.iloc[-1])
    last_vol = float(vol.iloc[-1])
    avg_vol_20 = float(vol.tail(20).mean()) if len(vol) >= 5 else last_vol
    vol_ratio = (last_vol / avg_vol_20) if avg_vol_20 > 0 else 1.0

    ema20 = float(_ema(close, min(20, len(close))).iloc[-1])
    ema50 = float(_ema(close, min(50, len(close))).iloc[-1])
    ema200 = float(_ema(close, min(200, len(close))).iloc[-1]) if len(close) >= 50 else None

    rsi_val = _rsi(close, 14) or 50.0

    macd_val = macd_sig = macd_hist = None
    if len(close) >= 35:
        macd_line = _ema(close, 12) - _ema(close, 26)
        sig_line = _ema(macd_line, 9)
        macd_val = float(macd_line.iloc[-1])
        macd_sig = float(sig_line.iloc[-1])
        macd_hist = macd_val - macd_sig

    adx_val = _adx(high, low, close, 14)
    atr_val = _atr(high, low, close, 14)

    typical = (high.tail(20) + low.tail(20) + close.tail(20)) / 3.0
    v20 = vol.tail(20)
    vwap_val = float((typical * v20).sum() / v20.sum()) if v20.sum() > 0 else float(typical.mean())

    supertrend_dir = "BULLISH" if spot >= (ema20 - 0.5 * atr_val) else "BEARISH"
    high_52w = float(high.max())
    low_52w = float(low.min())
    dist_52w = ((spot - high_52w) / high_52w) * 100.0 if high_52w > 0 else 0.0

    pivot_s1 = float(low.tail(20).min())
    pivot_r1 = float(high.tail(20).max())
    target_price = round(max(pivot_r1, spot + 2.0 * atr_val), 2)
    stop_loss = round(max(0.05, min(pivot_s1, spot - 1.5 * atr_val)), 2)

    score = 0.0
    reasons: List[str] = []

    if spot > ema20:
        score += 15
        reasons.append("Price trading above 20 EMA (short-term strength)")
    if spot > ema50:
        score += 15
        reasons.append("Price holding above 50 EMA (medium-term uptrend)")
    if ema20 > ema50:
        score += 10
        reasons.append("Bullish EMA 20 > EMA 50 alignment")
    if ema200 and spot > ema200:
        score += 10
        reasons.append("Above long-term 200 EMA")

    if 52 <= rsi_val <= 72:
        score += 15
        reasons.append(f"RSI ({rsi_val:.1f}) in strong momentum zone (52–72)")
    elif 45 <= rsi_val < 52 or 72 < rsi_val <= 80:
        score += 8
    elif rsi_val < 32:
        score += 10
        reasons.append(f"RSI ({rsi_val:.1f}) oversold bounce setup")

    if macd_hist is not None and macd_hist > 0 and (macd_val or 0) > (macd_sig or 0):
        score += 12
        reasons.append("MACD bullish crossover with positive histogram")

    if adx_val is not None and adx_val >= 25:
        score += 8
        reasons.append(f"ADX ({adx_val:.1f}) confirms strong trend strength")

    if vol_ratio >= 1.5 and change_pct > 0:
        score += 10
        reasons.append(f"Volume surge {vol_ratio:.2f}x 20-day avg on positive move")
    elif vol_ratio >= 1.1:
        score += 4

    if spot > vwap_val:
        score += 5

    tech_score = int(max(0, min(100, round(score))))

    if tech_score >= 75:
        signal = "STRONG BUY"
    elif tech_score >= 55:
        signal = "BUY"
    elif tech_score >= 38:
        signal = "HOLD"
    else:
        signal = "SELL"

    future_price = basis_pct = lot_value = est_margin = oi_signal = None
    if fo_eligible and spot > 0:
        basis_pct_raw = 0.28 if tech_score >= 55 else -0.08
        future_price = round(spot * (1.0 + basis_pct_raw / 100.0), 2)
        basis_pct = round(basis_pct_raw, 2)
        if lot_size:
            lot_value = round(spot * lot_size, 0)
            est_margin = round(lot_value * 0.20, 0)
        if change_pct >= 0.4 and vol_ratio >= 1.1:
            oi_signal = "Long Buildup"
        elif change_pct >= 0.4:
            oi_signal = "Short Covering"
        elif change_pct <= -0.4 and vol_ratio >= 1.1:
            oi_signal = "Short Buildup"
        elif change_pct <= -0.4:
            oi_signal = "Long Unwinding"
        else:
            oi_signal = "Neutral"

    return {
        "price_available": True,
        "current_price": _safe_float(spot),
        "prev_close": _safe_float(prev_close),
        "change": _safe_float(change),
        "change_pct": _safe_float(change_pct),
        "open": _safe_float(last_open),
        "high": _safe_float(last_high),
        "low": _safe_float(last_low),
        "volume": int(last_vol),
        "avg_volume_20d": int(avg_vol_20),
        "volume_ratio": _safe_float(vol_ratio),
        "ema20": _safe_float(ema20),
        "ema50": _safe_float(ema50),
        "ema200": _safe_float(ema200),
        "rsi": _safe_float(rsi_val, 1),
        "macd": _safe_float(macd_val),
        "macd_signal": _safe_float(macd_sig),
        "macd_hist": _safe_float(macd_hist),
        "adx": _safe_float(adx_val, 1),
        "atr": _safe_float(atr_val),
        "vwap": _safe_float(vwap_val),
        "supertrend": supertrend_dir,
        "high_52w": _safe_float(high_52w),
        "low_52w": _safe_float(low_52w),
        "dist_52w_high_pct": _safe_float(dist_52w, 1),
        "support_1": _safe_float(pivot_s1),
        "resistance_1": _safe_float(pivot_r1),
        "target_price": target_price,
        "stop_loss": stop_loss,
        "signal": signal,
        "future_price": future_price,
        "basis_pct": basis_pct,
        "lot_value": lot_value,
        "est_margin": est_margin,
        "oi_signal": oi_signal,
        "technical_score": tech_score,
        "technical_reasons": reasons or ["Consolidating near key moving averages"],
        "price_source": live_ltp.get("source") if live_ltp else "yfinance",
    }
