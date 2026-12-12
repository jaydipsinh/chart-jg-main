# Legacy Frontend Inventory (`frontend/src/`)

## 1. Old Router Map (`frontend/src/App.tsx`) — 40+ Routes

### Overview & Screeners
- `/` -> `Dashboard.tsx`
- `/future-stocks` -> `FutureStocks.tsx` (1,321 lines, had local `FNO_TERMINAL_ACCESS` gate & `buildSyntheticFOStock` fallback)
- `/all-stocks` -> `AllStocks.tsx`
- `/heatmap` -> `HeatMap.tsx`
- `/quant-screener` -> `QuantScreener.tsx`
- `/price-shockers` -> `PriceShockers.tsx`
- `/volume-3d-shockers` -> `Volume3DShockers.tsx`
- `/volume-5d-shockers` -> `Volume5DShockers.tsx`
- `/volume-7d-shockers` -> `Volume7DShockers.tsx`
- `/target-matrix` -> `TargetMatrix.tsx`
- `/today-result` -> `TodayResult.tsx`
- `/latest-events`, `/events` -> `LatestEvents.tsx` (927 lines, static placeholder fallback `FALLBACK_LATEST_EVENTS`)

### Market Data & Trading Screens
- `/top-buyers` -> `TopBuyers.tsx`
- `/top-sellers` -> `TopSellers.tsx`
- `/volume-best` -> `VolumeBest.tsx`
- `/top-buy` -> `TopBuy.tsx`
- `/swing-buy` -> `SwingBuy.tsx`
- `/weekly-buy` -> `WeeklyBuy.tsx`
- `/monthly-buy` -> `MonthlyBuy.tsx`
- `/breakout` -> `Breakout.tsx`
- `/momentum` -> `Momentum.tsx`
- `/ema-screener` -> `EmaScreener.tsx`
- `/volume-shockers` -> `VolumeShockers.tsx`
- `/long-buildup` -> `LongBuildup.tsx`
- `/short-covering` -> `ShortCovering.tsx`
- `/oi-analysis` -> `OiAnalysis.tsx`

### Analysis, Education, IPO & Utilities
- `/formula`, `/formula-understanding`, `/strategy-masterclass` -> `Formula.tsx`
- `/signal` -> `Signal.tsx`
- `/history` -> `History.tsx`
- `/indicators` -> `Indicators.tsx`
- `/backtest` -> `Backtest.tsx`
- `/universe` -> `Universe.tsx`
- `/ipo`, `/ipo/history`, `/ipo/:ipo_id` -> `IPODashboard.tsx`, `IPOHistory.tsx`, `IPODetail.tsx`
- `/watchlist` -> `Watchlist.tsx`
- `/portfolio` -> `Portfolio.tsx`
- `/scanner` -> `Scanner.tsx`
- `/settings` -> `Settings.tsx`
- `/stock/:symbol` -> `StockDetail.tsx`

---

## 2. Old Sidebar Hierarchy (`frontend/src/components/Layout.tsx`)

1. **Overview (11 items):** Dashboard, Latest Events (`NEW`), Quant Screener (`100-PT`), Price Shockers (`HOT`), Today's Result (`LIVE`), Target Matrix (`LIVE`), IPO Assistant (`LIVE`), All Stocks, Formula Guide (`DAY 1-30`), F&O Stocks, Heat Map
2. **Market Data (3 items):** Top Buyers, Top Sellers, Volume Best
3. **Trading Screens (collapsible, 11 items):** Price Shockers *(duplicate)*, 3-Volume Shockers, 5-Volume Shockers, 7-Volume Shockers, Target & SMC Matrix *(duplicate)*, Quant Screener *(duplicate)*, Today's Result *(duplicate)*, Intraday, Swing, Weekly, Monthly
4. **Analysis (collapsible, 6 items):** Formula Masterclass *(duplicate)*, Signal, Indicators, History, Backtest, Universe
5. **Tools (collapsible, 3 items):** Scanner, Watchlist, Settings
6. **Mobile Bottom Navigation:** Home (`/`), Stocks (`/all-stocks`), Scan (`/scanner`), Watch (`/watchlist`)

---

## 3. Legacy Technical Debt Removed in Restructure
- `frontend/src/services/api.ts` (1,118 lines): Had hardcoded prices (`nifty_price: 25800.60`), `FALLBACK_LATEST_EVENTS`, and `buildSyntheticFOStock`.
- `frontend/src/utils/live_prices.json` & `frontend/src/data/latestEventsData.ts`: Static snapshots causing stale prices across reloads.
- `frontend/src/theme/theme.ts`: Previously threw `ReferenceError: mode is not defined` on `MuiTableCell.styleOverrides.stickyHeader` when static object referenced `mode`.
- `@capacitor/*` Android packages unused in web deployment.
