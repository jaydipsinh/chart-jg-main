"""Live & EOD price feed engine: Angel One SmartAPI (optional via env) + Yahoo Finance batch OHLCV."""
import base64
import hashlib
import hmac
import logging
import struct
import time
from typing import Any, Dict, List, Optional

import pandas as pd
import requests
import yfinance as yf

from app.core.config import (
    ANGEL_API_KEY,
    ANGEL_CLIENT_ID,
    ANGEL_PASSWORD,
    ANGEL_TOTP_SECRET,
)
from app.core.market_session import get_market_session_status

logger = logging.getLogger(__name__)

# NSE Cash Token Mapping for fast Angel One LTP override when configured
ANGEL_TOKEN_MAP: Dict[str, str] = {
    "TATASTEEL": "3499", "BEL": "383", "RELIANCE": "2885", "SBIN": "3045",
    "ICICIBANK": "4963", "INFY": "1594", "TCS": "11536", "HDFCBANK": "1333",
    "NTPC": "11630", "BANKBARODA": "4668", "TATAMOTORS": "3456", "BHARTIARTL": "10604",
    "LT": "11483", "HAL": "2303", "VEDL": "3071", "COALINDIA": "20374",
    "ONGC": "2475", "POWERGRID": "14977", "BPCL": "526", "IOC": "1624",
    "MARUTI": "10999", "SUNPHARMA": "3351", "TITAN": "3506", "WIPRO": "3787",
    "JSWSTEEL": "11723", "ADANIENT": "25", "ADANIPORTS": "15083", "CIPLA": "694",
    "DRREDDY": "881", "EICHERMOT": "910", "HEROMOTOCO": "1348", "DIVISLAB": "10940",
    "APOLLOHOSP": "157", "HINDUNILVR": "1394", "ITC": "1660", "KOTAKBANK": "1922",
    "AXISBANK": "5900", "ASIANPAINT": "236", "HCLTECH": "7229", "ULTRACEMCO": "11532",
    "BAJAJFINSV": "16675", "BAJFINANCE": "317", "GRASIM": "1232", "TATACONSUM": "3432",
    "BAJAJ-AUTO": "16669", "HINDALCO": "1363", "INDUSINDBK": "5258", "SBILIFE": "21808",
    "HDFCLIFE": "467",
}


def _generate_totp(secret: str) -> str:
    if not secret:
        return ""
    try:
        clean = secret.upper().replace(" ", "")
        pad = len(clean) % 8
        if pad:
            clean += "=" * (8 - pad)
        key = base64.b32decode(clean, casefold=True)
        intervals = int(time.time()) // 30
        msg = struct.pack(">Q", intervals)
        h = hmac.new(key, msg, hashlib.sha1).digest()
        offset = h[-1] & 0x0F
        code = (struct.unpack(">I", h[offset:offset + 4])[0] & 0x7FFFFFFF) % 1000000
        return f"{code:06d}"
    except Exception as exc:
        logger.warning("TOTP generation failed: %s", exc)
        return ""


class AngelOneClient:
    """Optional Angel One SmartAPI live quote client driven strictly by environment variables."""

    def __init__(self) -> None:
        self.base_url = "https://apiconnect.angelbroking.com"
        self.jwt_token: Optional[str] = None
        self.token_expiry: float = 0.0

    @property
    def configured(self) -> bool:
        return bool(ANGEL_API_KEY and ANGEL_CLIENT_ID and ANGEL_PASSWORD and ANGEL_TOTP_SECRET)

    def _login(self) -> bool:
        if not self.configured:
            return False
        if self.jwt_token and time.time() < (self.token_expiry - 300):
            return True
        totp = _generate_totp(ANGEL_TOTP_SECRET)
        if not totp:
            return False
        headers = {
            "Content-Type": "application/json",
            "Accept": "application/json",
            "X-UserType": "USER",
            "X-SourceID": "WEB",
            "X-ClientLocalIP": "127.0.0.1",
            "X-ClientPublicIP": "127.0.0.1",
            "X-MACAddress": "00:00:00:00:00:00",
            "X-PrivateKey": ANGEL_API_KEY,
        }
        payload = {"clientcode": ANGEL_CLIENT_ID, "password": ANGEL_PASSWORD, "totp": totp}
        try:
            res = requests.post(
                f"{self.base_url}/rest/secure/angelbroking/user/v1/loginByPassword",
                json=payload, headers=headers, timeout=5,
            )
            if res.status_code == 200:
                body = res.json()
                if body.get("status") and body.get("data"):
                    self.jwt_token = body["data"].get("jwtToken")
                    self.token_expiry = time.time() + 86400
                    return True
        except Exception as exc:
            logger.debug("Angel One login skipped: %s", exc)
        return False

    def get_ltp(self, symbol: str) -> Optional[Dict[str, Any]]:
        clean = symbol.upper().replace(".NS", "")
        token = ANGEL_TOKEN_MAP.get(clean)
        if not token or not self._login():
            return None
        headers = {
            "Authorization": f"Bearer {self.jwt_token}",
            "Content-Type": "application/json",
            "Accept": "application/json",
            "X-UserType": "USER",
            "X-SourceID": "WEB",
            "X-ClientLocalIP": "127.0.0.1",
            "X-ClientPublicIP": "127.0.0.1",
            "X-MACAddress": "00:00:00:00:00:00",
            "X-PrivateKey": ANGEL_API_KEY,
        }
        payload = {"exchange": "NSE", "tradingsymbol": f"{clean}-EQ", "symboltoken": token}
        try:
            res = requests.post(
                f"{self.base_url}/rest/secure/angelbroking/order/v1/getLtpData",
                json=payload, headers=headers, timeout=4,
            )
            if res.status_code == 200:
                body = res.json()
                if body.get("status") and body.get("data"):
                    d = body["data"]
                    price = float(d.get("ltp") or d.get("close") or 0)
                    if price > 0:
                        return {
                            "price": price,
                            "open": float(d.get("open") or price),
                            "high": float(d.get("high") or price),
                            "low": float(d.get("low") or price),
                            "close": float(d.get("close") or price),
                            "source": "angel_one",
                        }
        except Exception as exc:
            logger.debug("Angel One LTP error for %s: %s", clean, exc)
        return None


angel_client = AngelOneClient()

# ── In-memory OHLCV & index caches ───────────────────────────────────────────
_ohlcv_cache: Dict[str, tuple[float, pd.DataFrame]] = {}
_index_cache: Dict[str, tuple[float, Dict[str, Any]]] = {}


def clear_price_cache() -> None:
    _ohlcv_cache.clear()
    _index_cache.clear()


def _ttl() -> int:
    return int(get_market_session_status()["cache_ttl_sec"])


def _normalize_single_df(df: Optional[pd.DataFrame]) -> pd.DataFrame:
    if df is None or df.empty:
        return pd.DataFrame()
    clean = df.copy()
    if isinstance(clean.columns, pd.MultiIndex):
        clean.columns = clean.columns.get_level_values(0)
    keep = [c for c in ["Open", "High", "Low", "Close", "Volume"] if c in clean.columns]
    if "Close" not in keep:
        return pd.DataFrame()
    clean = clean[keep].dropna(subset=["Close"])
    return clean


def get_ohlcv_single(symbol: str, period: str = "6mo") -> pd.DataFrame:
    clean = symbol.upper().replace(".NS", "")
    cache_key = f"{clean}:{period}"
    now = time.time()
    if cache_key in _ohlcv_cache:
        ts, cached_df = _ohlcv_cache[cache_key]
        if (now - ts) < _ttl():
            return cached_df

    try:
        df = yf.download(f"{clean}.NS", period=period, interval="1d", progress=False, auto_adjust=False)
        norm = _normalize_single_df(df)
        if not norm.empty:
            _ohlcv_cache[cache_key] = (now, norm)
            return norm
    except Exception as exc:
        logger.debug("yfinance single fetch failed for %s: %s", clean, exc)

    if cache_key in _ohlcv_cache:
        return _ohlcv_cache[cache_key][1]
    return pd.DataFrame()


def get_ohlcv_batch(symbols: List[str], period: str = "6mo") -> Dict[str, pd.DataFrame]:
    """Fetch OHLCV DataFrames for multiple symbols efficiently with per-symbol TTL cache."""
    now = time.time()
    ttl = _ttl()
    result: Dict[str, pd.DataFrame] = {}
    missing: List[str] = []

    for sym in symbols:
        clean = sym.upper().replace(".NS", "")
        key = f"{clean}:{period}"
        if key in _ohlcv_cache and (now - _ohlcv_cache[key][0]) < ttl:
            result[clean] = _ohlcv_cache[key][1]
        else:
            missing.append(clean)

    # Batch download in manageable chunks to avoid rate limiting or timeouts
    chunk_size = 50
    for i in range(0, len(missing), chunk_size):
        chunk = missing[i:i + chunk_size]
        tickers = [f"{s}.NS" for s in chunk]
        try:
            raw = yf.download(
                tickers=tickers,
                period=period,
                interval="1d",
                group_by="ticker",
                threads=True,
                progress=False,
                auto_adjust=False,
            )
            if raw is None or raw.empty:
                continue
            if len(chunk) == 1:
                norm = _normalize_single_df(raw)
                if not norm.empty:
                    _ohlcv_cache[f"{chunk[0]}:{period}"] = (now, norm)
                    result[chunk[0]] = norm
            else:
                for s in chunk:
                    t = f"{s}.NS"
                    sub_df = None
                    if isinstance(raw.columns, pd.MultiIndex):
                        if t in raw.columns.get_level_values(0):
                            sub_df = raw[t]
                        elif t in raw.columns.get_level_values(1):
                            sub_df = raw.xs(t, level=1, axis=1)
                    norm = _normalize_single_df(sub_df)
                    if not norm.empty:
                        _ohlcv_cache[f"{s}:{period}"] = (now, norm)
                        result[s] = norm
        except Exception as exc:
            logger.debug("Batch yfinance download failed for chunk %d: %s", i, exc)

    return result


def get_market_indices() -> Dict[str, Any]:
    """Return Nifty 50, Bank Nifty, India VIX + session info."""
    now = time.time()
    if "overview" in _index_cache and (now - _index_cache["overview"][0]) < _ttl():
        cached = dict(_index_cache["overview"][1])
        cached["session"] = get_market_session_status()
        return cached

    session = get_market_session_status()
    overview: Dict[str, Any] = {
        "nifty_price": None,
        "nifty_change_pct": None,
        "banknifty_price": None,
        "banknifty_change_pct": None,
        "vix": None,
        "vix_safe": True,
        "market_trend": "neutral",
        "angel_one_configured": angel_client.configured,
        "session": session,
    }

    tickers = {"^NSEI": "nifty", "^NSEBANK": "banknifty", "^INDIAVIX": "vix"}
    try:
        raw = yf.download(list(tickers.keys()), period="5d", interval="1d", group_by="ticker", progress=False)
        for tk, name in tickers.items():
            sub = None
            if raw is not None and not raw.empty:
                if isinstance(raw.columns, pd.MultiIndex) and tk in raw.columns.get_level_values(0):
                    sub = raw[tk].dropna(subset=["Close"])
            if sub is not None and len(sub) >= 1:
                last_close = float(sub["Close"].iloc[-1])
                prev_close = float(sub["Close"].iloc[-2]) if len(sub) >= 2 else last_close
                chg_pct = round(((last_close - prev_close) / prev_close) * 100, 2) if prev_close else 0.0
                if name == "vix":
                    overview["vix"] = round(last_close, 2)
                    overview["vix_safe"] = last_close < 20.0
                else:
                    overview[f"{name}_price"] = round(last_close, 2)
                    overview[f"{name}_change_pct"] = chg_pct
        nc = overview.get("nifty_change_pct")
        if nc is not None:
            overview["market_trend"] = "bullish" if nc >= 0.25 else ("bearish" if nc <= -0.25 else "neutral")
    except Exception as exc:
        logger.debug("Index fetch error: %s", exc)

    _index_cache["overview"] = (now, dict(overview))
    return overview
