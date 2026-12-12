"""Composite Priority Score & Multi-Column Priority Sorting Engine."""
from typing import Any, Dict, List, Optional, Tuple

WEIGHT_PRESETS: Dict[str, Tuple[int, int, int]] = {
    "balanced": (40, 35, 25),
    "technical_first": (60, 20, 20),
    "fundamental_first": (20, 60, 20),
    "event_driven": (25, 20, 55),
}

ALLOWED_SORT_FIELDS = {
    "total_points",
    "priority_score",
    "technical_score",
    "fundamental_score",
    "event_score",
    "current_price",
    "change_pct",
    "rsi",
    "volume_ratio",
    "adx",
    "market_cap_cr",
    "pe_ratio",
    "pb_ratio",
    "roe_pct",
    "debt_to_equity",
    "sales_growth_pct",
    "profit_growth_pct",
    "dividend_yield_pct",
    "lot_size",
    "basis_pct",
    "symbol",
    "name",
    "sector",
}


def compute_priority_score(
    tech_score: Optional[int],
    fund_score: Optional[int],
    event_score: Optional[int],
    preset: str = "balanced",
    w_tech: Optional[int] = None,
    w_fund: Optional[int] = None,
    w_event: Optional[int] = None,
) -> Optional[float]:
    """Weighted priority score across available pillar scores (0–100)."""
    pt, pf, pe = WEIGHT_PRESETS.get(preset, WEIGHT_PRESETS["balanced"])
    wt = pt if w_tech is None else max(0, w_tech)
    wf = pf if w_fund is None else max(0, w_fund)
    we = pe if w_event is None else max(0, w_event)

    terms: List[Tuple[float, float]] = []
    if tech_score is not None and wt > 0:
        terms.append((float(tech_score), float(wt)))
    if fund_score is not None and wf > 0:
        terms.append((float(fund_score), float(wf)))
    if event_score is not None and we > 0:
        terms.append((float(event_score), float(we)))

    if not terms:
        return None

    total_w = sum(w for _, w in terms)
    if total_w <= 0:
        return None
    weighted = sum(val * w for val, w in terms) / total_w
    return round(weighted, 1)


def compute_total_points_300(
    tech_score: Optional[int],
    fund_score: Optional[int],
    event_score: Optional[int],
) -> Optional[float]:
    """Merged 300-point sum across Technical (100) + Fundamental (100) + Event/News (100)."""
    if tech_score is None and fund_score is None and event_score is None:
        return None
    t = float(tech_score) if tech_score is not None else 0.0
    f = float(fund_score) if fund_score is not None else 0.0
    e = float(event_score) if event_score is not None else 0.0
    return round(t + f + e, 1)


def parse_multi_sort(sort_param: Optional[str]) -> List[Tuple[str, bool]]:
    """Parse 'priority_score:desc,technical_score:desc,roe_pct:desc' into [(field, is_desc)]."""
    if not sort_param or not sort_param.strip():
        return [("priority_score", True), ("technical_score", True), ("event_score", True)]

    parsed: List[Tuple[str, bool]] = []
    for part in sort_param.split(","):
        token = part.strip()
        if not token:
            continue
        if ":" in token:
            field, direction = token.split(":", 1)
            field = field.strip()
            is_desc = direction.strip().lower() != "asc"
        else:
            field = token
            is_desc = True
        if field in ALLOWED_SORT_FIELDS:
            parsed.append((field, is_desc))

    return parsed or [("priority_score", True), ("technical_score", True)]


def apply_multi_sort(rows: List[Dict[str, Any]], sort_spec: List[Tuple[str, bool]]) -> List[Dict[str, Any]]:
    """Stable multi-key sort where missing/None values always sink to the bottom."""
    result = list(rows)
    # Apply Python Timsort from lowest priority key to highest priority key
    for field, is_desc in reversed(sort_spec):
        non_null = [r for r in result if r.get(field) is not None]
        nulls = [r for r in result if r.get(field) is None]

        def _key(item: Dict[str, Any]) -> Any:
            val = item.get(field)
            if isinstance(val, str):
                return val.lower()
            return val

        non_null.sort(key=_key, reverse=is_desc)
        result = non_null + nulls
    return result
