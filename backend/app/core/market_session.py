"""NSE Market Session Service (IST hours & holiday calendar)."""
import json
import os
from datetime import date, datetime, time, timedelta
from typing import Dict, Optional
import pytz

from app.core.config import DATA_DIR, CACHE_TTL_LIVE_SEC, CACHE_TTL_EOD_SEC

IST = pytz.timezone("Asia/Kolkata")
MARKET_OPEN = time(9, 15)
PRE_OPEN_START = time(9, 0)
MARKET_CLOSE = time(15, 30)


def _load_holidays() -> Dict[str, str]:
    path = os.path.join(DATA_DIR, "holidays.json")
    try:
        if os.path.exists(path):
            with open(path, "r", encoding="utf-8") as f:
                raw = json.load(f)
            return {str(k): str(v) for k, v in raw.items()}
    except Exception:
        pass
    return {}


_HOLIDAYS = _load_holidays()


def get_market_session_status(now_dt: Optional[datetime] = None) -> Dict:
    """Return current NSE session state and cache TTL guidance."""
    now = now_dt.astimezone(IST) if now_dt else datetime.now(IST)
    today_iso = now.date().isoformat()
    holiday_name = _HOLIDAYS.get(today_iso)
    is_weekend = now.weekday() >= 5
    is_trading_day = (not is_weekend) and (holiday_name is None)
    cur_t = now.time().replace(tzinfo=None)

    if holiday_name:
        status = "HOLIDAY"
        is_open = False
        message = f"Market Closed — {holiday_name}"
    elif is_weekend:
        status = "CLOSED"
        is_open = False
        message = "Market Closed — Weekend"
    elif PRE_OPEN_START <= cur_t < MARKET_OPEN:
        status = "PRE_OPEN"
        is_open = False
        message = "NSE Pre-Open Session (09:00–09:15 IST)"
    elif MARKET_OPEN <= cur_t <= MARKET_CLOSE:
        status = "LIVE"
        is_open = True
        message = "NSE Live Market Session Active"
    else:
        status = "CLOSED"
        is_open = False
        message = "Market Closed — Showing Last Close (EOD)"

    return {
        "is_open": is_open,
        "is_trading_day": is_trading_day,
        "status": status,
        "data_source": "live" if is_open else "eod",
        "message": message,
        "current_time_ist": now.strftime("%Y-%m-%d %H:%M:%S IST"),
        "open_time": "09:15 IST",
        "close_time": "15:30 IST",
        "holiday_name": holiday_name,
        "cache_ttl_sec": CACHE_TTL_LIVE_SEC if is_open else CACHE_TTL_EOD_SEC,
    }
