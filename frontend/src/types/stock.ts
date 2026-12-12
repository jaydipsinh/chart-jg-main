export type UniverseType = 'futures' | 'all';
export type PillarType = 'all' | 'master_300' | 'technical' | 'fundamental' | 'events';
export type PriorityPreset = 'balanced' | 'technical_first' | 'fundamental_first' | 'event_driven';

export interface SortCriterion {
  field: string;
  dir: 'asc' | 'desc';
}

export interface StockItem {
  symbol: string;
  ticker: string;
  name: string;
  sector: string;
  cap_category: string;
  fo_eligible: boolean;
  lot_size: number | null;

  // Composite Priority & Merged 300-Pt Score
  priority_score: number | null;
  total_points: number | null;

  // Technical Pillar
  price_available: boolean;
  current_price: number | null;
  prev_close: number | null;
  change: number | null;
  change_pct: number | null;
  open: number | null;
  high: number | null;
  low: number | null;
  volume: number | null;
  avg_volume_20d: number | null;
  volume_ratio: number | null;
  ema20: number | null;
  ema50: number | null;
  ema200: number | null;
  rsi: number | null;
  macd: number | null;
  macd_signal: number | null;
  macd_hist: number | null;
  adx: number | null;
  atr: number | null;
  vwap: number | null;
  supertrend: string | null;
  high_52w: number | null;
  low_52w: number | null;
  dist_52w_high_pct: number | null;
  support_1: number | null;
  resistance_1: number | null;
  target_price: number | null;
  stop_loss: number | null;
  signal: string;
  future_price: number | null;
  basis_pct: number | null;
  lot_value: number | null;
  est_margin: number | null;
  oi_signal: string | null;
  technical_score: number | null;
  technical_reasons: string[];
  price_source: string;

  // Fundamental Pillar
  fundamental_available: boolean;
  market_cap_cr: number | null;
  pe_ratio: number | null;
  pb_ratio: number | null;
  roe_pct: number | null;
  roa_pct: number | null;
  op_margin_pct: number | null;
  debt_to_equity: number | null;
  sales_growth_pct: number | null;
  profit_growth_pct: number | null;
  eps: number | null;
  dividend_yield_pct: number | null;
  book_value: number | null;
  promoter_holding_pct: number | null;
  inst_holding_pct: number | null;
  fundamental_score: number | null;
  fundamental_grade: string;
  fundamental_reasons: string[];
  fundamental_source: string;

  // Event & News Pillar
  event_score: number | null;
  event_sentiment: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE' | string;
  event_category: string;
  latest_event_headline: string;
  latest_event_date: string;
  news_count: number;
}

export interface StocksListResponse {
  universe: UniverseType;
  pillar: PillarType;
  preset: PriorityPreset;
  sort: SortCriterion[];
  page: number;
  limit: number;
  total: number;
  total_universe: number;
  total_pages: number;
  universe_counts: { futures: number; all: number };
  sectors: string[];
  stocks: StockItem[];
  timestamp: string;
}

export interface EventArticle {
  symbol?: string | null;
  company_name?: string;
  sector?: string;
  headline: string;
  category: string;
  sentiment: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE' | string;
  published_at: string;
  publisher: string;
  url: string;
  source: string;
  details?: string;
  impact_score?: number;
}

export interface CandlePoint {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface MarketOverview {
  nifty_price: number | null;
  nifty_change_pct: number | null;
  banknifty_price: number | null;
  banknifty_change_pct: number | null;
  vix: number | null;
  vix_safe: boolean;
  market_trend: string;
  angel_one_configured: boolean;
  session: {
    is_open: boolean;
    is_trading_day: boolean;
    status: string;
    data_source: string;
    message: string;
    current_time_ist: string;
    open_time: string;
    close_time: string;
    holiday_name: string | null;
  };
}

export interface StockDetailResponse {
  meta: {
    symbol: string;
    ticker: string;
    name: string;
    sector: string;
    cap_category: string;
    fo_eligible: boolean;
    lot_size: number | null;
  };
  priority_score: number | null;
  total_points: number | null;
  preset: PriorityPreset;
  technical: Partial<StockItem> & { technical_score: number | null; technical_reasons: string[] };
  fundamental: Partial<StockItem> & { fundamental_score: number | null; fundamental_grade: string; fundamental_reasons: string[] };
  events_news: {
    event_score: number | null;
    event_sentiment: string;
    event_category: string;
    latest_event_headline: string;
    latest_event_date: string;
    news_count: number;
    events_list: EventArticle[];
  };
  candles: CandlePoint[];
  market_overview: MarketOverview;
  timestamp: string;
}
