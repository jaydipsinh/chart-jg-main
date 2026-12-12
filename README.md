# Stock AI 4.0 — Technical, Fundamental & Event/News Equity Platform

Clean-slate equity analytics platform focused exclusively on **3 Analysis Pillars** across **2 Universes** with **Priority-Based Multiple Sorts**.

## 2 Stock Universes
1. **Futures Share (`F&O`)** — `/futures` (~235 NSE F&O stocks with Lot Size, Futures Basis %, Est. Margin & OI Signal)
2. **All Share (`NSE`)** — `/all-stocks` (Full NSE listed equity universe with Cap & Sector filters)

## 3 Analysis Pillars
1. **Technical (`/technical`)** — Real OHLCV-computed indicators (EMA 20/50/200, RSI 14, MACD, ADX, ATR, VWAP, Supertrend, Target & Stop Loss)
2. **Fundamental (`/fundamental`)** — Real valuation & financial health metrics via Yahoo Finance (P/E, P/B, ROE %, ROA %, Op Margin %, Debt/Equity, Sales & Profit Growth %, Holdings)
3. **Event & News (`/events-news`)** — Live RSS & Yahoo Finance news + corporate event sentiment & catalyst scoring

## Deployment
- **Frontend:** Vercel (`vercel.json` builds `frontend/` and proxies `/api/*` to Railway)
- **Backend:** Railway (`Dockerfile` / `railway.json` runs `uvicorn main:app` -> `backend/app/main.py`)
- **Legacy Archive:** Previous pages, menus, routes & metadata snapshots are preserved in `legacy/`.
