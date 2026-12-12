# Legacy Backend Inventory (`backend/`)

## 1. Old FastAPI Entrypoints & Routers

### Entrypoints
- Root `main.py` & `backend/main.py` -> imported `app.main:app`
- `backend/api/index.py` -> legacy Vercel Python serverless adapter
- `backend/app/main.py` -> FastAPI app mounting 3 routers (`api.routes`, `scanner.routes`, `ipo.routes`)

### Old Router 1: `backend/app/api/routes.py` (867 lines)
- `GET /api/health`
- `GET /api/market`, `/api/indicators`, `/api/signal`, `/api/history`, `POST /api/cache/clear`
- `GET /api/analysis/gap`, `/api/analysis/orb`
- `GET /api/stocks/list`, `/api/stocks/quotes`
- Legacy aliases: `/api/indices`, `/api/stocks`, `/api/performers`, `/api/chart/{symbol}`
- Market status & session: `/api/market-status`, `/api/market-session/config`, `/api/market-session/reload-holidays`, `/api/market-overview`
- Cache/Engine: `/api/cache/status`, `/api/cache/eod-snapshot`, `/api/engine/status`, `/api/engine/live`, `/api/engine/eod`, `/api/engine/previous-day`, `/api/engine/batch`, `/api/engine/index/{ticker}`, `/api/engine/market-overview`, `/api/engine/eod-snapshot`
- `GET /api/stock/{symbol}`

### Old Router 2: `backend/app/scanner/routes.py` (1,666 lines)
- `GET /api/all-stocks`, `/api/all-stocks/master`, `/api/future-stocks`, `/api/heatmap`
- `GET /api/top-buy`, `/api/swing-buy`, `/api/weekly-buy`, `/api/monthly-buy`
- `GET /api/breakout`, `/api/momentum`, `/api/long-build-up`, `/api/short-covering`
- `GET /api/volume-shockers`, `/api/volume-best`, `/api/top-buyers`, `/api/top-sellers`
- `GET /api/ema-screener`, `/api/oi-analysis`, `/api/scanner`
- `GET /api/price-shockers`, `/api/volume-3d-shockers`, `/api/volume-5d-shockers`, `/api/volume-7d-shockers`
- `GET /api/quant-screener`, `/api/target-matrix`
- `GET /api/latest-events`, `/api/events`, `/api/upcoming-events`, `/api/stock-news`
- `GET/POST/DELETE /api/watchlist`, `/api/notifications`, `/api/export/csv`, `/api/formula`

### Old Router 3: `backend/app/ipo/routes.py`
- `GET /api/ipo/list`, `/api/ipo/{ipo_id}`, `/api/ipo/{ipo_id}/subscription`, `/api/ipo/{ipo_id}/gmp-trend`, `/api/ipo/{ipo_id}/rating`, `/api/ipo/{ipo_id}/recommendation`, `/api/ipo/history/all`, `POST /api/ipo/admin/refresh`

---

## 2. Critical Issues Identified & Fixed in Rebuild
1. **Fake Fundamentals (`backend/app/domain/fundamentals.py`):** Used deterministic `random.seed(seed)` to fabricate ROE, ROCE, Debt/Equity, Sales Growth, and Profit Growth instead of querying real financial statements.
2. **Duplicate Services:** Two separate indicator/scanner/market engines existed (`app/domain/` + `app/services/` vs `app/scanner/`).
3. **Static Events (`backend/app/scanner/events_data.py`):** Hardcoded Nov 2026 event list without live RSS/Yahoo/corporate news fetching.
4. **Hardcoded Credential Fallbacks (`backend/app/services/angel_one_service.py`):** Had fallback credential literals in Python source; replaced in rebuild with strict environment variable lookup (`os.getenv`).
5. **Hardcoded Base Prices (`REAL_BASE_PRICES` in `scanner/market_data.py`):** Stale hardcoded prices removed in favor of live Angel One + Yahoo Finance data.
