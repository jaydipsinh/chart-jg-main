# Legacy Config, Deployment & Reference Snapshots

## 1. Vercel Frontend + Proxy (`vercel.json`)
- Framework: `vite`
- Build command: `cd frontend && npm install && npm run build`
- Output directory: `frontend/dist`
- Production API Rewrite:
  - `/api/:path*` -> `https://brave-success-production-6aea.up.railway.app/api/:path*`
- SPA Rewrite:
  - `/((?!api|assets|.*\\..*).*)` -> `/index.html`

## 2. Railway Backend Container (`Dockerfile`, `railway.json`)
- Base image: `python:3.11-slim`
- Entrypoint: `uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1`
- Healthcheck path: `/` (`healthcheckTimeout: 180`, `restartPolicyType: ON_FAILURE`)
- Required Railway Environment Variables:
  - `PORT` (injected by Railway)
  - `CORS_ORIGINS` (e.g., `https://chart-jg-main.vercel.app,http://localhost:5173`)
  - `ANGEL_API_KEY`, `ANGEL_CLIENT_ID`, `ANGEL_PASSWORD`, `ANGEL_TOTP_SECRET` (for Angel One SmartAPI live LTP feed)
  - Optional backups: `TWELVEDATA_API_KEY`, `ALPHAVANTAGE_API_KEY`

## 3. Legacy Formula Library Highlights (`formula_data.py`)
Kept as reference notes for technical signal thresholds used in the rebuilt Technical Engine:
- **RSI (14):** Bullish momentum zone `55–70`, Oversold `< 30`, Overbought `> 80`.
- **MACD (12, 26, 9):** Bullish when MACD crosses above Signal / zero line with positive histogram.
- **ADX (14):** Strong trend `>= 25`, Explosive trend `>= 40` (`+DI > -DI` bullish).
- **EMA Trend Alignment:** Price vs EMA 20 / EMA 50 / EMA 200 golden structure.
- **Put-Call Ratio (PCR):** Derivative sentiment indicator (`< 0.65` oversold, `> 1.40` overbought).

## 4. Legacy Events & News Taxonomy (`events_data.py`)
Legacy event categories consolidated into the rebuilt **Event & News Engine**:
- **Work Orders & Contracts** (e.g., `LT`, `BHEL`, `COCHINSHIP`, `RVNL`, `DIXON`)
- **Quarterly Earnings / Results** (e.g., `TRENT`, `ZOMATO`, `BANKBARODA`, `TATASTEEL`, `INDUSINDBK`, `ASIANPAINT`)
- **Institutional / Promoter Activity** (`FII / DII Accumulation`, `Promoter Buying & Pledge`)
- **Corporate Actions & Calendar** (`Dividends`, `Board Meetings`, `Bonus/Splits`, `Regulatory & Policy`)

## 5. Legacy Angel One Token Map (`angel_one_service.py`)
Top NSE cash equity tokens mapped for Angel One `getLtpData`:
`TATASTEEL: 3499`, `BEL: 383`, `RELIANCE: 2885`, `SBIN: 3045`, `ICICIBANK: 4963`, `INFY: 1594`, `TCS: 11536`, `HDFCBANK: 1333`, `NTPC: 11630`, `BANKBARODA: 4668`, `TATAMOTORS: 3456`, `BHARTIARTL: 10604`, `LT: 11483`, `HAL: 2303`, `VEDL: 3071`, `COALINDIA: 20374`, `ONGC: 2475`, `POWERGRID: 14977`, `BPCL: 526`, `IOC: 1624`, `MARUTI: 10999`, `SUNPHARMA: 3351`, `TITAN: 3506`, `WIPRO: 3787`, `JSWSTEEL: 11723`, `ADANIENT: 25`, `ADANIPORTS: 15083`, `CIPLA: 694`, `DRREDDY: 881`, `EICHERMOT: 910`, `HEROMOTOCO: 1348`, `DIVISLAB: 10940`, `APOLLOHOSP: 157`, `HINDUNILVR: 1394`, `ITC: 1660`, `KOTAKBANK: 1922`, `AXISBANK: 5900`, `ASIANPAINT: 236`, `HCLTECH: 7229`, `ULTRACEMCO: 11532`, `BAJAJFINSV: 16675`, `BAJFINANCE: 317`, `GRASIM: 1232`, `TATACONSUM: 3432`, `BAJAJ-AUTO: 16669`, `HINDALCO: 1363`, `INDUSINDBK: 5258`, `SBILIFE: 21808`, `HDFCLIFE: 467`.
