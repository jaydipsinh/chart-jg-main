import axios from 'axios';
import type {
  EventArticle,
  MarketOverview,
  PillarType,
  PriorityPreset,
  SortCriterion,
  StockDetailResponse,
  StockItem,
  StocksListResponse,
  UniverseType,
} from '../types/stock';

export const getApiBaseUrl = (): string => {
  if (typeof window !== 'undefined') {
    const custom = localStorage.getItem('CUSTOM_API_URL');
    if (custom && custom.trim()) {
      let trimmed = custom.trim().replace(/\/+$/, '');
      if (!trimmed.endsWith('/api')) trimmed += '/api';
      return trimmed;
    }
  }
  return import.meta.env.VITE_API_URL || '/api';
};

export type DataProvider = 'angel_one' | 'yfinance';

export const getPreferredProvider = (): DataProvider => {
  if (typeof window !== 'undefined') {
    const p = localStorage.getItem('PREFERRED_DATA_PROVIDER');
    if (p === 'angel_one' || p === 'yfinance') return p;
  }
  return 'angel_one';
};

export const setPreferredProvider = (provider: DataProvider) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem('PREFERRED_DATA_PROVIDER', provider);
    window.dispatchEvent(new CustomEvent('data-provider-changed', { detail: provider }));
  }
};

export const api = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: 25000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  config.baseURL = getApiBaseUrl();
  const provider = getPreferredProvider();
  config.params = { provider, ...(config.params || {}) };
  config.headers['X-Data-Provider'] = provider;
  if (typeof window !== 'undefined') {
    const ak = localStorage.getItem('ANGEL_API_KEY') || '';
    const cid = localStorage.getItem('ANGEL_CLIENT_ID') || '';
    const pwd = localStorage.getItem('ANGEL_PASSWORD') || '';
    const totp = localStorage.getItem('ANGEL_TOTP_SECRET') || '';
    if (ak && cid && pwd && totp) {
      config.headers['X-Angel-Api-Key'] = ak;
      config.headers['X-Angel-Client-Id'] = cid;
      config.headers['X-Angel-Password'] = pwd;
      config.headers['X-Angel-Totp-Secret'] = totp;
    }
  }
  return config;
});

export async function testAngelOneConnection(): Promise<{ ok: boolean; message: string }> {
  const { data } = await api.post('/angel/test');
  return data;
}

export const serializeSortStack = (sorts: SortCriterion[]): string =>
  sorts.map((s) => `${s.field}:${s.dir}`).join(',');

export async function fetchHealth() {
  const { data } = await api.get('/health');
  return data;
}

export async function fetchMarket(): Promise<MarketOverview> {
  const { data } = await api.get<MarketOverview>('/market');
  return data;
}

export interface StocksQueryParams {
  universe: UniverseType;
  pillar?: PillarType;
  preset?: PriorityPreset;
  sort?: SortCriterion[];
  cap?: string;
  sector?: string;
  signal?: string;
  sentiment?: string;
  search?: string;
  min_priority?: number;
  page?: number;
  limit?: number;
  enrich?: boolean;
}

export async function fetchStocksList(params: StocksQueryParams): Promise<StocksListResponse> {
  const query: Record<string, any> = {
    universe: params.universe,
    pillar: params.pillar || 'all',
    preset: params.preset || 'balanced',
    page: params.page || 1,
    limit: params.limit || 50,
    enrich: params.enrich ?? true,
  };
  if (params.sort && params.sort.length > 0) query.sort = serializeSortStack(params.sort);
  if (params.cap && params.cap !== 'ALL') query.cap = params.cap;
  if (params.sector && params.sector !== 'ALL') query.sector = params.sector;
  if (params.signal && params.signal !== 'ALL') query.signal = params.signal;
  if (params.sentiment && params.sentiment !== 'ALL') query.sentiment = params.sentiment;
  if (params.search && params.search.trim()) query.search = params.search.trim();
  if (params.min_priority && params.min_priority > 0) query.min_priority = params.min_priority;

  const { data } = await api.get<StocksListResponse>('/stocks', { params: query });
  return data;
}

export async function fetchStockDetail(symbol: string, preset: PriorityPreset = 'balanced'): Promise<StockDetailResponse> {
  const { data } = await api.get<StockDetailResponse>(`/stocks/${encodeURIComponent(symbol)}`, {
    params: { preset },
  });
  return data;
}

export async function fetchEventsFeed(params: {
  universe: UniverseType;
  category?: string;
  sentiment?: string;
  search?: string;
}): Promise<{ universe: UniverseType; total: number; events: EventArticle[]; timestamp: string }> {
  const { data } = await api.get('/events', { params });
  return data;
}

export async function fetchWatchlist(preset: PriorityPreset = 'balanced'): Promise<{ symbols: string[]; stocks: StockItem[] }> {
  const { data } = await api.get('/watchlist', { params: { preset } });
  return data;
}

export async function addToWatchlist(symbol: string) {
  const { data } = await api.post('/watchlist', { symbol });
  return data;
}

export async function removeFromWatchlist(symbol: string) {
  const { data } = await api.delete(`/watchlist/${encodeURIComponent(symbol)}`);
  return data;
}

export async function refreshBackendCache() {
  const { data } = await api.post('/cache/refresh');
  return data;
}
