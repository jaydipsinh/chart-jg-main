# Stock AI Screener — Clean-Slate Restructure & Redevelopment Blueprint

**Repository:** `chart-jg-main`  
**Hosting Targets:** **Vercel** (Frontend SPA + `/api/*` proxy) & **Railway** (FastAPI Backend API)  
**Core Objective:** Delete legacy bloated/redundant pages and synthetic mock generators, retain only verified required market/symbol/deployment foundations, and re-develop a focused, high-speed platform built exclusively around **3 Pillars (Technical, Fundamental, Event/News)** across **2 Universe Options (`1. Futures / F&O Shares` & `2. All NSE Shares`)** with **Priority-Based Ranking & Multiple-Column Sorting**.

---

## 1. Current Codebase Audit: All Links, Menus, Sublinks & Routes

### 1.1 Current Top AppBar & Global Controls (`frontend/src/components/Layout.tsx`)
| Area | Element | Current Behavior | Restructure Action |
|---|---|---|---|
| **Brand** | `STOCK AI • NSE SCREENER • 4000+` | Static brand badge | **KEEP & SIMPLIFY** |
| **Global Search** | Symbol Autocomplete (`/stock/:symbol`) | Uses `fetchFutureStocks({ limit: 500 })` only | **KEEP & UPGRADE** (Search across both F&O + All NSE Shares) |
| **NIFTY Ticker** | Nifty 50 Price, % Change, India VIX | Live overview chip | **KEEP** |
| **Data Controls** | `DataSourceSelector`, `ManualRefreshButton` | Switches provider + triggers refetch | **KEEP** |
| **Session Status** | `GlobalMarketStatus` + `MarketStatusBar` | Shows LIVE / CLOSED / Holiday session | **KEEP** |
| **Notifications** | Bell icon -> `/watchlist` | Marks unread notifications read | **MERGE** into Alerts/Events or Watchlist |
| **Theme Toggle** | Dark / Light mode toggle | Redux `toggleTheme` + MUI theme | **KEEP** (with fixed `theme.ts` stickyHeader callback) |

### 1.2 Current Left Sidebar Menu & Sublinks (`frontend/src/components/Layout.tsx` & `frontend/src/App.tsx`)

#### Section A — Overview (11 Links)
| Menu Label | Route | Target Page | Duplicate / Status | Restructure Action |
|---|---|---|---|---|
| Dashboard | `/` | `Dashboard.tsx` | Primary overview | **REBUILD** as Priority Unified Screener |
| Latest Events | `/latest-events` (alias `/events`) | `LatestEvents.tsx` | Uses hardcoded static data fallback | **REBUILD** with live Event & News engine |
| Quant Screener | `/quant-screener` | `QuantScreener.tsx` | **Duplicate** (also under Trading) | **REMOVE** (logic merged into Technical + Fundamental Priority Score) |
| Price Shockers | `/price-shockers` | `PriceShockers.tsx` | **Duplicate** (also under Trading) | **REMOVE** (covered by Priority Multi-Sort `% Change`) |
| Today's Result | `/today-result` | `TodayResult.tsx` | **Duplicate** (also under Trading) | **MERGE** into Event & News Tracker (`Earnings / Results` tab) |
| Target Matrix | `/target-matrix` | `TargetMatrix.tsx` | **Duplicate** (also under Trading) | **MERGE** into Technical Screener / Stock 360° |
| IPO Assistant | `/ipo`, `/ipo/history`, `/ipo/:ipo_id` | `IPODashboard.tsx`, `IPODetail.tsx`, `IPOHistory.tsx` | Out of scope (IPO) | **REMOVE ENTIRELY** |
| All Stocks | `/all-stocks` | `AllStocks.tsx` | Core universe #2 | **REBUILD** as Core Option 2 (`All NSE Shares`) |
| Formula Guide | `/formula-understanding` (`/formula`, `/strategy-masterclass`) | `Formula.tsx` | **Duplicate** (also under Analysis); static guide | **REMOVE** |
| F&O Stocks | `/future-stocks` | `FutureStocks.tsx` | Core universe #1 (has synthetic fallback) | **REBUILD** as Core Option 1 (`Futures / F&O Shares`) |
| Heat Map | `/heatmap` | `HeatMap.tsx` | Extra visualization | **REMOVE** |

#### Section B — Market Data (3 Links)
| Menu Label | Route | Target Page | Restructure Action |
|---|---|---|---|
| Top Buyers | `/top-buyers` | `TopBuyers.tsx` | **REMOVE** (use Technical / Volume / Delivery sort instead) |
| Top Sellers | `/top-sellers` | `TopSellers.tsx` | **REMOVE** (use `% Change ASC` / Bearish signal sort instead) |
| Volume Best | `/volume-best` | `VolumeBest.tsx` | **REMOVE** (use `Volume Ratio DESC` sort instead) |

#### Section C — Trading Screens (11 Collapsible Sublinks)
| Sublink Label | Route | Target Page | Restructure Action |
|---|---|---|---|
| Price Shockers | `/price-shockers` | `PriceShockers.tsx` | **REMOVE** |
| 3-Volume Shockers | `/volume-3d-shockers` | `Volume3DShockers.tsx` | **REMOVE** |
| 5-Volume Shockers | `/volume-5d-shockers` | `Volume5DShockers.tsx` | **REMOVE** |
| 7-Volume Shockers | `/volume-7d-shockers` | `Volume7DShockers.tsx` | **REMOVE** |
| Target & SMC Matrix | `/target-matrix` | `TargetMatrix.tsx` | **REMOVE** |
| Quant Screener | `/quant-screener` | `QuantScreener.tsx` | **REMOVE** |
| Today's Result | `/today-result` | `TodayResult.tsx` | **MERGE** -> `/events-news` |
| Intraday | `/top-buy` | `TopBuy.tsx` | **REMOVE** (replaced by Technical filter/preset) |
| Swing | `/swing-buy` | `SwingBuy.tsx` | **REMOVE** (replaced by Technical filter/preset) |
| Weekly | `/weekly-buy` | `WeeklyBuy.tsx` | **REMOVE** (replaced by Technical filter/preset) |
| Monthly | `/monthly-buy` | `MonthlyBuy.tsx` | **REMOVE** (replaced by Technical filter/preset) |

#### Section D — Analysis (6 Collapsible Sublinks)
| Sublink Label | Route | Target Page | Restructure Action |
|---|---|---|---|
| Formula Masterclass | `/formula-understanding` | `Formula.tsx` | **REMOVE** |
| Signal | `/signal` | `Signal.tsx` | **REMOVE** (folded into Technical + Stock 360°) |
| Indicators | `/indicators` | `Indicators.tsx` | **REMOVE** (folded into Technical + Stock 360°) |
| History | `/history` | `History.tsx` | **REMOVE** (folded into Stock 360° Chart) |
| Backtest | `/backtest` | `Backtest.tsx` | **REMOVE** |
| Universe | `/universe` | `Universe.tsx` | **REMOVE** |

#### Section E — Tools (3 Collapsible Sublinks) & Hidden/Unlinked Routes
| Menu / Route | Route | Target Page | Restructure Action |
|---|---|---|---|
| Scanner | `/scanner` | `Scanner.tsx` | **REMOVE** (superseded by Priority Screener) |
| Watchlist | `/watchlist` | `Watchlist.tsx` | **KEEP & CLEAN UP** |
| Settings | `/settings` | `Settings.tsx` | **KEEP & CLEAN UP** (Railway API URL + Angel One status) |
| Breakout *(unlinked in sidebar)* | `/breakout` | `Breakout.tsx` | **REMOVE** |
| Momentum *(unlinked in sidebar)* | `/momentum` | `Momentum.tsx` | **REMOVE** |
| EMA Screener *(unlinked in sidebar)* | `/ema-screener` | `EmaScreener.tsx` | **REMOVE** |
| Volume Shockers *(unlinked in sidebar)* | `/volume-shockers` | `VolumeShockers.tsx` | **REMOVE** |
| Long Buildup *(unlinked in sidebar)* | `/long-buildup` | `LongBuildup.tsx` | **REMOVE** (keep OI Buildup metric inside `F&O Shares`) |
| Short Covering *(unlinked in sidebar)* | `/short-covering` | `ShortCovering.tsx` | **REMOVE** (keep OI Covering metric inside `F&O Shares`) |
| OI Analysis *(unlinked in sidebar)* | `/oi-analysis` | `OiAnalysis.tsx` | **REMOVE** (keep OI/PCR columns inside `F&O Shares`) |
| Portfolio *(unlinked in sidebar)* | `/portfolio` | `Portfolio.tsx` | **REMOVE** |
| Login *(unlinked)* | `/login` | `Login.tsx` | **REMOVE** |
| Stock Detail *(click-through)* | `/stock/:symbol` | `StockDetail.tsx` | **REBUILD** as **Stock 360°** (Technical + Fundamental + Event/News) |

#### Section F — Mobile Bottom Navigation (`Layout.tsx`)
- Current: `Home (/)`, `Stocks (/all-stocks)`, `Scan (/scanner)`, `Watch (/watchlist)`
- New: `Priority (/)`, `Futures (/futures)`, `All Shares (/all-stocks)`, `Events (/events-news)`

---

## 2. Current Backend Endpoint & Module Audit

### 2.1 Existing Backend Routes (`backend/app/api/routes.py`, `scanner/routes.py`, `ipo/routes.py`)
| Route Group | Existing Endpoints | Issue in Current Code | Restructure Action |
|---|---|---|---|
| **Health & Market** | `/api/health`, `/api/market`, `/api/market-overview`, `/api/market-status`, `/api/market-session/*`, `/api/engine/*` | Duplicated across `api/routes.py` AND `scanner/routes.py` | **CONSOLIDATE** into `/api/health` & `/api/market/*` |
| **F&O & All Stocks** | `/api/future-stocks`, `/api/all-stocks`, `/api/all-stocks/master`, `/api/stocks/list`, `/api/stocks/quotes` | Redundant endpoints; missing multi-sort & real fundamentals | **REPLACE** with unified `/api/stocks` (`universe=futures\|all`, multi-sort) |
| **20+ Screener Endpoints** | `/top-buy`, `/swing-buy`, `/weekly-buy`, `/monthly-buy`, `/breakout`, `/momentum`, `/long-build-up`, `/short-covering`, `/volume-shockers`, `/volume-best`, `/top-buyers`, `/top-sellers`, `/ema-screener`, `/oi-analysis`, `/price-shockers`, `/volume-3d/5d/7d-shockers`, `/quant-screener`, `/target-matrix`, `/heatmap`, `/scanner` | Massive code duplication; returns same `ScanResult` object filtered slightly differently | **DELETE ALL** — replaced by `/api/stocks` query filters & multi-sort |
| **Fundamentals** | `backend/app/domain/fundamentals.py` | **Uses `random.seed(seed)` synthetic fake metrics!** | **DELETE FAKE LOGIC** -> replace with real `yfinance` / Screener fundamental fetcher |
| **Events & News** | `/api/latest-events`, `/api/upcoming-events`, `/api/stock-news` (`events_data.py`) | Hardcoded static database (stale Nov 2026) | **REBUILD** with dynamic NSE/RSS/yfinance news & corporate calendar + cached fallback |
| **Stock Detail** | `/api/stock/{symbol}`, `/api/indicators`, `/api/signal`, `/api/history` | Fragmented across two routers | **CONSOLIDATE** into `/api/stocks/{symbol}` (Technical + Fundamental + Event/News + OHLCV) |
| **IPO Module** | `/api/ipo/*` (8 routes in `backend/app/ipo/`) | Unrelated to core 3-pillar equity platform | **DELETE ENTIRELY** |
| **Legacy / Unused** | `/api/indices`, `/api/stocks`, `/api/performers`, `/api/chart/{symbol}`, `/api/formula`, `/api/analysis/gap`, `/api/analysis/orb`, `ml_engine.py`, `backtest.py` | Unused or mock heuristics | **DELETE ENTIRELY** |

---

## 3. Track Required Information vs. Remove Extra Unnecessary

### 3.1 Required Assets & Information to Track & Preserve Before Deletion
1. **Deployment & Hosting Wiring (Vercel + Railway):**
   - `vercel.json`: Production rewrite `/api/:path*` -> `https://brave-success-production-6aea.up.railway.app/api/:path*`, SPA fallback to `/index.html`, `buildCommand`, `outputDirectory`.
   - Railway Backend Config: `Dockerfile`, `railway.json`, `start.sh`, `requirements.txt`, Python `3.11-slim`, `uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}`.
   - Environment variable contract: `PORT`, `CORS_ORIGINS`, `ANGEL_API_KEY`, `ANGEL_CLIENT_ID`, `ANGEL_PASSWORD`, `ANGEL_TOTP_SECRET` (kept strictly in Railway/Vercel env vars — **no hardcoded credentials in new code**).
2. **Stock Universes (`backend/symbols.py` & `frontend/src/utils/fnoUniverse.ts`):**
   - Verified list of **~209 NSE F&O stocks** (`NIFTY_FUTURES_SYMBOLS` + F&O lot sizes/sectors).
   - Verified list of **NSE All Shares** (`LARGE_CAP_SYMBOLS`, `MID_CAP_SYMBOLS`, `SMALL_CAP_SYMBOLS`, `COMPANY_NAMES`).
3. **Live Price & Market Session Foundations:**
   - `angel_one_service.py`: Pure-Python RFC 6238 TOTP generator + Angel One SmartAPI live LTP/quotes integration.
   - `yfinance`: Historical OHLCV candles, 52W High/Low, and real fundamental ratios (`trailingPE`, `priceToBook`, `returnOnEquity`, `debtToEquity`, `revenueGrowth`, `earningsGrowth`, `marketCap`, `dividendYield`, `heldPercentInsiders`, `heldPercentInstitutions`).
   - `market_session.py` + `holidays.json`: NSE IST market hours (`09:15–15:30 IST`), pre-open/closed session detection, holiday calendar.
4. **UI Standards Already Requested by User:**
   - Dark / Light theme (`theme.ts` with proper `({ theme }) => ...` stickyHeader callback — fixing the blank-page crash).
   - **Always-fixed sticky table headers** on vertical scroll (`maxHeight` bounded `TableContainer` + solid header background + horizontal scroll sync).

### 3.2 Extra / Unnecessary Items to Remove Completely
- **Frontend deletions (~35 files):**
  - Pages: `Backtest.tsx`, `Breakout.tsx`, `EmaScreener.tsx`, `Formula.tsx`, `HeatMap.tsx`, `History.tsx`, `Indicators.tsx`, `IPODashboard.tsx`, `IPODetail.tsx`, `IPOHistory.tsx`, `Login.tsx`, `LongBuildup.tsx`, `Momentum.tsx`, `MonthlyBuy.tsx`, `OiAnalysis.tsx`, `Portfolio.tsx`, `PriceShockers.tsx`, `QuantScreener.tsx`, `Scanner.tsx`, `ShortCovering.tsx`, `Signal.tsx`, `SwingBuy.tsx`, `TargetMatrix.tsx`, `TodayResult.tsx`, `TopBuy.tsx`, `TopBuyers.tsx`, `TopSellers.tsx`, `Universe.tsx`, `Volume3DShockers.tsx`, `Volume5DShockers.tsx`, `Volume7DShockers.tsx`, `VolumeBest.tsx`, `VolumeShockers.tsx`, `WeeklyBuy.tsx`.
  - Components/Data/Services: `components/ipo/*`, `services/ipoApi.ts`, `utils/live_prices.json`, `buildSyntheticFOStock` & synthetic generators in `fnoUniverse.ts`, `FALLBACK_*` mock payloads in `api.ts` (1,118 lines -> shrink to <250 lines), `LatestEventsData.ts` massive hardcoded list, unused `@capacitor/*` Android bloat if web-only (keep `package.json` lean).
- **Backend deletions:**
  - `backend/app/ipo/*` (entire IPO subsystem)
  - `backend/app/domain/fundamentals.py` (random-seed fake generator), `ml_engine.py`, `backtest.py`, `risk.py`
  - Duplicate scanner copies (`backend/app/domain/scanner.py` vs `backend/app/scanner/scanner.py`), `formula_data.py`, `scanner/backtest.py`, legacy endpoints in `api/routes.py`
  - Duplicate root-level `main.py`, `Dockerfile`, `railway.toml`, `nixpacks.toml`, `Procfile`, `start.sh` vs `backend/` copies (standardize **one clear Railway root or `backend/` path** so deployments never mismatch).

---

## 4. New Clean-Slate Architecture

### 4.1 The 3 Core Analysis Pillars (Only)
Every stock evaluated by the backend receives **3 independent real-data sub-scores (0–100)** and a configurable **Master Priority Score (0–100)**:

| Pillar | Real Data Inputs | Computed Score (0–100) | Key Columns Displayed |
|---|---|---|---|
| **1. Technical** | Angel One / `yfinance` OHLCV (`ta` library) | `technical_score` | CMP, % Chg, RSI(14), EMA 20/50/200 Alignment, MACD, ADX, Supertrend, VWAP, Volume Ratio, 52W Proximity, *(F&O: Fut Price, Basis %, OI, OI Chg %, PCR, Lot Size)* |
| **2. Fundamental** | `yfinance` `Ticker.info` / quarterly financials (cached) | `fundamental_score` | Market Cap Tier, P/E, P/B, ROE %, ROCE %, Debt/Equity, Sales Growth %, Profit Growth %, EPS, Dividend Yield %, Promoter/Inst Holding % |
| **3. Event & News** | NSE Announcements / Corporate Calendar / RSS Financial News + Sentiment Engine | `event_score` | Latest Event/News Headline, Event Category (`Earnings`, `Work Order`, `Dividend/Split`, `FII/Bulk Deal`, `News Catalyst`), Impact (`Positive` / `Neutral` / `Negative`), Event Date, Catalyst Tag |

> **Master Priority Score Formula (Configurable Weight Presets):**
> $$\text{Priority Score} = w_T \cdot \text{Technical} + w_F \cdot \text{Fundamental} + w_E \cdot \text{Event/News}$$
> - **Balanced (Default):** `40% Technical + 35% Fundamental + 25% Event/News`
> - **Technical First:** `60% Technical + 20% Fundamental + 20% Event/News`
> - **Fundamental First:** `20% Technical + 60% Fundamental + 20% Event/News`
> - **Event / News Driven:** `25% Technical + 20% Fundamental + 55% Event/News`

---

### 4.2 The 2 Core Stock Universe Options
Every main screener & API endpoint supports **explicit 2-option universe switching**:

| Option | UI Label & Route | Stock Scope | Specialized Behavior |
|---|---|---|---|
| **Option 1** | **Futures Share (F&O)** (`/futures`) | ~209 NSE F&O Stocks | Shows Lot Size, Futures LTP, Basis/Premium %, OI, OI Change %, PCR, alongside Technical + Fundamental + Event/News scores. Instant fast scan (~209 tickers). |
| **Option 2** | **All Share (NSE All)** (`/all-stocks`) | Full NSE Listed Equities (~4,000 symbols indexed, batch-scanned/paginated with Large / Mid / Small Cap filter) | Server-side search, cap-tier filter, fast cached snapshot + on-demand enrichment for Technical, Fundamental, and Event/News columns without freezing browser. |

---

### 4.3 Priority Display & Multi-Column Sorting Engine
Users can sort stocks by **multiple priority rules simultaneously** (both on the backend API and interactively in the UI):

- **Multi-Sort Stack (Up to 3–4 Sort Keys in Priority Order):**
  - Example 1: `1st: Master Priority DESC` → `2nd: Event Score DESC` → `3rd: Technical Score DESC`
  - Example 2: `1st: Event Impact DESC` → `2nd: Fundamental Score DESC` → `3rd: RSI ASC`
  - Example 3: `1st: Technical Score DESC` → `2nd: Volume Ratio DESC` → `3rd: ROE % DESC`
- **API Query Contract:**
  - `GET /api/stocks?universe=futures|all&pillar=all|technical|fundamental|events&sort=priority_score:desc,technical_score:desc,fundamental_score:desc&cap=ALL|LARGE|MID|SMALL&sector=...&search=...&page=1&limit=100`
- **UI Multi-Sort Toolbar:**
  - Quick Preset Chips: `Top Priority Overall`, `High Tech + Strong Fund`, `Breaking News + Breakout`, `Value + Momentum`.
  - Interactive **Sort Priority Bar**: Add / reorder / toggle ASC-DESC pills (`Priority 1`, `Priority 2`, `Priority 3`) + Shift-Click table headers for instant multi-sort.
  - **Fixed Sticky Header Table**: Every table uses bounded `TableContainer` (`maxHeight: 74vh`, `overflow: 'auto'`) with opaque `stickyHeader` columns.

---

## 5. Clean New Menu, Sublink & Route Map

Only **8 clean routes** in the entire application (down from 42+):

| Sidebar Group | Menu / Sublink Label | Route | Purpose |
|---|---|---|---|
| **Core Screener** | **Priority Dashboard** | `/` | Unified 3-Pillar Priority Table with `F&O Shares` / `All Shares` switcher, KPI cards, & Multi-Sort Builder |
| **Universes (2 Options)** | **1. Futures Share (F&O)** | `/futures` | Dedicated F&O Stocks (~209) view with Lot Size, Fut Price, OI, Basis + Tech/Fund/Event scores |
| | **2. All Share (NSE)** | `/all-stocks` | Full NSE Equities directory with Cap-tier filters + Tech/Fund/Event priority sorting |
| **3 Pillars** | **Technical Analysis** | `/technical` | Deep Technical screener (EMA, RSI, MACD, ADX, Supertrend, VWAP, Breakout) + `Futures / All` toggle |
| | **Fundamental Analysis** | `/fundamental` | Deep Fundamental screener (P/E, P/B, ROE, ROCE, D/E, Growth, Holdings) + `Futures / All` toggle |
| | **Event & News Shares** | `/events-news` | Live Corporate Events, Quarterly Results, Work Orders & Stock News Impact + `Futures / All` toggle |
| **Utilities** | **Watchlist** | `/watchlist` | Saved priority stocks tracked across all 3 pillars |
| | **Settings** | `/settings` | Railway Backend URL, Angel One feed status, Priority Weight configuration |
| **Detail Route** | **Stock 360°** *(click any row)* | `/stock/:symbol` | Single-stock deep dive with Tab 1: Technical & Chart, Tab 2: Fundamentals, Tab 3: Events & News |

---

## 6. Clean Target Repository File Tree

```text
chart-jg-main/
├── vercel.json                        # Vercel SPA rewrite + /api -> Railway proxy
├── RESTRUCTURE_BLUEPRINT.md           # This blueprint document
├── backend/
│   ├── Dockerfile                     # Single clean Railway container definition
│   ├── railway.json                   # Railway build/healthcheck config
│   ├── requirements.txt               # Slim FastAPI + yfinance + pandas + ta + httpx
│   ├── symbols.py                     # Clean NSE F&O (~209) + All NSE symbols metadata
│   └── app/
│       ├── main.py                    # Clean FastAPI app + CORS + scheduler lifespan
│       ├── core/
│       │   ├── config.py              # Env vars (CORS, Angel One env, cache TTLs)
│       │   └── market_session.py      # NSE IST session & holidays.json
│       ├── engines/
│       │   ├── price_feed.py          # Angel One SmartAPI + yfinance live/EOD price feed
│       │   ├── technical_engine.py    # Real OHLCV indicator & Technical Score (0-100)
│       │   ├── fundamental_engine.py  # Real yfinance/Screener fundamentals & Score (0-100)
│       │   ├── event_news_engine.py   # Live NSE/RSS news, earnings & Event Score (0-100)
│       │   └── priority_sorter.py     # Composite Priority Score + Multi-column sorting engine
│       ├── services/
│       │   └── stock_aggregator.py    # Merges Tech + Fund + Event data with TTL caching
│       └── api/
│           ├── schemas.py             # Unified Pydantic schemas (no duplicate models)
│           └── routes.py              # Clean REST routes: /health, /market, /stocks, /stocks/{sym}, /events, /watchlist
└── frontend/
    ├── package.json                   # Clean React 19 + MUI 6 + React Query + Recharts + Axios
    └── src/
        ├── App.tsx                    # Clean 8-route router + ErrorBoundary + Theme
        ├── theme/theme.ts             # Fixed dark/light theme with callback stickyHeader
        ├── types/stock.ts             # Unified Stock, Filter, Universe & MultiSort types
        ├── services/api.ts            # Concise typed Axios client (<250 lines, zero fake fallback generators)
        ├── components/
        │   ├── Layout.tsx             # Clean sidebar (Core + 2 Universes + 3 Pillars + Tools)
        │   ├── UniverseSwitch.tsx     # Reusable [1) Futures Share | 2) All Share] toggle
        │   ├── MultiSortBar.tsx       # Priority Weight presets + 3-level Multi-Sort builder
        │   └── PriorityStockTable.tsx # Sticky-header data table with pillar badges & column views
        └── pages/
            ├── Dashboard.tsx          # Priority Dashboard (/)
            ├── FuturesShares.tsx      # 1) Futures Share (/futures)
            ├── AllShares.tsx          # 2) All Share (/all-stocks)
            ├── TechnicalScreener.tsx  # Technical Pillar (/technical)
            ├── FundamentalScreener.tsx# Fundamental Pillar (/fundamental)
            ├── EventsNewsPage.tsx     # Event & News Pillar (/events-news)
            ├── StockDetail.tsx        # Stock 360° (/stock/:symbol)
            ├── Watchlist.tsx          # Watchlist (/watchlist)
            └── Settings.tsx           # API Health & Priority Weights (/settings)
```

---

## 7. Phased Sub-Task Plan & Approval Gates

Please review and approve the sub-tasks below. **No destructive deletion or live deployment will run until approved.**

- **Sub-Task 1 — Backup Snapshot & Required Data Verification**
  - Snapshot `backend/symbols.py`, `holidays.json`, `vercel.json`, Railway config, and verify live Railway & Angel One environment variable names (without hardcoding secrets).
- **Sub-Task 2 — Clean Removal of Extra / Unnecessary Legacy Code**
  - Delete the 30+ redundant frontend pages, IPO module, fake `fundamentals.py` (`random.seed`), synthetic F&O generators, `ml_engine.py`, `backtest.py`, duplicate root files, and redundant backend routes.
- **Sub-Task 3 — Rebuild Slim FastAPI Backend (3 Pillars + 2 Universes + Multi-Sort)**
  - Implement `technical_engine.py`, `fundamental_engine.py` (real metrics), `event_news_engine.py` (real news/events feed), `priority_sorter.py` (multi-column sort + weighted Priority Score), and unified `/api/stocks?universe=futures|all&sort=...` endpoints.
- **Sub-Task 4 — Rebuild Clean React/MUI Frontend**
  - Implement clean `Layout.tsx`, `UniverseSwitch` (`Futures Share` / `All Share`), `MultiSortBar`, sticky-header `PriorityStockTable`, and the 8 core pages (`/`, `/futures`, `/all-stocks`, `/technical`, `/fundamental`, `/events-news`, `/stock/:symbol`, `/watchlist`, `/settings`).
- **Sub-Task 5 — Local Build & End-to-End Verification**
  - Run TypeScript check (`tsc --noEmit`), production `vite build`, FastAPI `pytest` / endpoint verification for both `futures` and `all` universes + multi-sort combinations, and verify zero blank-screen runtime errors.
- **Sub-Task 6 — Final User Approval Gate -> Live Deployment (Vercel & Railway)**
  - Present full local verification results and diffs. **Ask final user approval** before pushing to GitHub `main` to trigger **Vercel** and **Railway** live deployment, then verify live production URLs (`HTTP 200` + live API response).
