"""Clean dual-universe registry: 1) Futures Share (F&O) and 2) All NSE Shares."""
import json
import os
from functools import lru_cache
from typing import Dict, List, Optional

from app.core.config import DATA_DIR
from symbols import (
    LARGE_CAP_SYMBOLS,
    MID_CAP_SYMBOLS,
    SMALL_CAP_SYMBOLS,
    NIFTY_FUTURES_SYMBOLS,
    COMPANY_NAMES,
)


def _infer_sector(sym: str) -> str:
    s = sym.upper()
    if any(k in s for k in ["BANK", "FIN", "CHOLA", "MUTHOOT", "SHRIRAM", "SBICARD", "LIFE", "AMC", "CDSL", "BSE", "MCX", "ANGELONE", "NUVAMA"]):
        return "Banking & Finance"
    if any(k in s for k in ["TCS", "INFY", "TECHM", "WIPRO", "HCL", "PERSISTENT", "COFORGE", "MPHASIS", "LTTS", "TATAELXSI", "OFSS", "BSOFT", "KPIT", "LTIM", "CYIENT", "NAUKRI", "TATATECH", "INDIAMART"]):
        return "IT & Tech"
    if any(k in s for k in ["PHARMA", "SUN", "CIPLA", "REDDY", "DIVIS", "LUPIN", "AURO", "ALKEM", "BIOCON", "GLENMARK", "TORRENT", "TORNT", "APOLLO", "MAXHEALTH", "LAURUS", "IPCA", "GRANULES", "LALPATH", "METROPOLIS", "SYNGENE", "ZYDUS", "ABBOT"]):
        return "Pharma & Healthcare"
    if any(k in s for k in ["MARUTI", "M&M", "TATAMOTORS", "HERO", "EICHER", "BAJAJ-AUTO", "TVS", "ASHOK", "BALKRIS", "MRF", "BOSCH", "BHARATFORG", "SONA", "EXIDE", "UNOMINDA", "TIINDIA", "MOTHERSON", "ESCORTS"]):
        return "Auto & Ancillaries"
    if any(k in s for k in ["RELIANCE", "ONGC", "NTPC", "POWERGRID", "BPCL", "IOC", "GAIL", "ADANIPWR", "ADANIPOWER", "ADANIGREEN", "TATAPOWER", "NHPC", "IREDA", "SJVN", "SUZLON", "OIL", "PETRONET", "CESC", "IGL", "MGL", "GUJGAS", "HINDPETRO", "JSWENERGY", "INOXWIND", "TORNTPOWER"]):
        return "Energy & Power"
    if any(k in s for k in ["HINDUNILVR", "ITC", "NESTLE", "BRITANNIA", "TATACONSUM", "COLPAL", "DABUR", "MARICO", "GODREJCP", "VBL", "UBL", "BALRAMCHIN"]):
        return "FMCG"
    if any(k in s for k in ["STEEL", "TATASTEEL", "JSWSTEEL", "HINDALCO", "COAL", "VEDL", "NMDC", "NATIONALUM", "SAIL", "JINDAL", "ADANIENT", "HINDCOPPER", "APLAPOLLO"]):
        return "Metals & Mining"
    if any(k in s for k in ["DLF", "LODHA", "GODREJPROP", "OBEROI", "PRESTIGE", "PHOENIX", "IRB", "RVNL", "CONCOR", "JSWINFRA", "GMRINFRA"]):
        return "Realty & Infrastructure"
    if any(k in s for k in ["ULTRACEM", "AMBUJA", "ACC", "DALBHARAT", "RAMCO", "JKCEMENT", "SHREECEM", "GRASIM", "ASTRAL", "INDIACEM", "NBCC"]):
        return "Cement & Construction"
    if any(k in s for k in ["SIEMENS", "ABB", "HAL", "BEL", "BDL", "CGPOWER", "COCHINSHIP", "MAZDOCK", "BHEL", "CUMMINS", "POLYCAB", "KEI", "LT", "DIXON", "HAVELLS", "VOLTAS"]):
        return "Capital Goods & Defence"
    if any(k in s for k in ["AARTI", "ATUL", "CHAMBL", "COROMANDEL", "DEEPAK", "GNFC", "NAVIN", "PIDILIT", "PIIND", "SOLAR", "SRF", "TATACHEM", "UPL"]):
        return "Chemicals"
    if any(k in s for k in ["AIRTEL", "BHARTIARTL", "INDUSTOWER", "TATACOMM", "IDEA"]):
        return "Telecom"
    if any(k in s for k in ["TITAN", "TRENT", "INDIGO", "INDHOTEL", "JUBLFOOD", "KALYAN", "PAGEIND", "ZOMATO", "BATA", "BERGEPAINT", "ASIANPAINT", "CROMPTON", "ABFRL", "AMBER", "PVR", "ZEEL", "SUNTV", "DELTACORP"]):
        return "Consumer Discretionary"
    return "Diversified"


@lru_cache(maxsize=1)
def _load_universe_records() -> List[Dict]:
    """Build unified deduplicated stock catalog with F&O metadata first."""
    records: List[Dict] = []
    seen: set = set()

    fno_path = os.path.join(DATA_DIR, "fno_master.json")
    fno_items: List[Dict] = []
    if os.path.exists(fno_path):
        try:
            with open(fno_path, "r", encoding="utf-8") as f:
                fno_items = json.load(f)
        except Exception:
            fno_items = []

    large_set = {s.replace(".NS", "") for s in LARGE_CAP_SYMBOLS}
    mid_set = {s.replace(".NS", "") for s in MID_CAP_SYMBOLS}

    for item in fno_items:
        sym = str(item["symbol"]).upper().replace(".NS", "")
        if sym in seen:
            continue
        seen.add(sym)
        records.append({
            "symbol": sym,
            "ticker": f"{sym}.NS",
            "name": item.get("name") or COMPANY_NAMES.get(f"{sym}.NS", sym),
            "sector": item.get("sector") or _infer_sector(sym),
            "cap_category": item.get("cap_category") or ("Large Cap" if sym in large_set else "Mid Cap"),
            "fo_eligible": True,
            "lot_size": int(item.get("lot_size") or 500),
        })

    for ticker in NIFTY_FUTURES_SYMBOLS:
        sym = ticker.replace(".NS", "").upper()
        if sym in seen:
            continue
        seen.add(sym)
        records.append({
            "symbol": sym,
            "ticker": ticker,
            "name": COMPANY_NAMES.get(ticker, sym),
            "sector": _infer_sector(sym),
            "cap_category": "Large Cap" if sym in large_set else ("Mid Cap" if sym in mid_set else "Mid Cap"),
            "fo_eligible": True,
            "lot_size": 500,
        })

    for ticker in LARGE_CAP_SYMBOLS:
        sym = ticker.replace(".NS", "").upper()
        if sym in seen:
            continue
        seen.add(sym)
        records.append({
            "symbol": sym,
            "ticker": ticker,
            "name": COMPANY_NAMES.get(ticker, sym),
            "sector": _infer_sector(sym),
            "cap_category": "Large Cap",
            "fo_eligible": False,
            "lot_size": None,
        })

    for ticker in MID_CAP_SYMBOLS:
        sym = ticker.replace(".NS", "").upper()
        if sym in seen:
            continue
        seen.add(sym)
        records.append({
            "symbol": sym,
            "ticker": ticker,
            "name": COMPANY_NAMES.get(ticker, sym),
            "sector": _infer_sector(sym),
            "cap_category": "Mid Cap",
            "fo_eligible": False,
            "lot_size": None,
        })

    for ticker in SMALL_CAP_SYMBOLS:
        sym = ticker.replace(".NS", "").upper()
        if sym in seen:
            continue
        seen.add(sym)
        records.append({
            "symbol": sym,
            "ticker": ticker,
            "name": COMPANY_NAMES.get(ticker, sym),
            "sector": _infer_sector(sym),
            "cap_category": "Small Cap",
            "fo_eligible": False,
            "lot_size": None,
        })

    for ticker, comp_name in COMPANY_NAMES.items():
        if not isinstance(ticker, str) or not ticker.endswith(".NS"):
            continue
        sym = ticker.replace(".NS", "").upper().strip()
        if not sym or sym in seen:
            continue
        seen.add(sym)
        records.append({
            "symbol": sym,
            "ticker": ticker,
            "name": comp_name or sym,
            "sector": _infer_sector(sym),
            "cap_category": "Small Cap",
            "fo_eligible": False,
            "lot_size": None,
        })

    return records


def get_universe(universe: str = "futures") -> List[Dict]:
    """Return 'futures' (Option 1: F&O only) or 'all' (Option 2: All NSE equities)."""
    all_records = _load_universe_records()
    if str(universe).lower().strip() in ("futures", "fno", "fo", "1"):
        return [r for r in all_records if r["fo_eligible"]]
    return all_records


def get_stock_meta(symbol: str) -> Optional[Dict]:
    sym = symbol.upper().replace(".NS", "").strip()
    for r in _load_universe_records():
        if r["symbol"] == sym:
            return r
    return {
        "symbol": sym,
        "ticker": f"{sym}.NS",
        "name": COMPANY_NAMES.get(f"{sym}.NS", sym),
        "sector": _infer_sector(sym),
        "cap_category": "Mid Cap",
        "fo_eligible": False,
        "lot_size": None,
    }


def get_universe_counts() -> Dict[str, int]:
    all_records = _load_universe_records()
    futures_count = sum(1 for r in all_records if r["fo_eligible"])
    return {"futures": futures_count, "all": len(all_records)}
