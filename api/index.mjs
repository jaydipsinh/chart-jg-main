import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeTechnicalProfile } from './_lib/indicators.mjs';
import { applyMultiSort, computePriorityScore, computeTotalPoints300, parseMultiSort } from './_lib/priority.mjs';
import {
  clearAllCaches,
  emptyFundamentalProfile,
  fetchAngelOneLtp,
  fetchGoogleNewsRss,
  fetchMarketIndices,
  fetchStockEvents,
  fetchYahooChart,
  fetchYahooFundamental,
  getMarketSessionStatus,
  resolveAngelCreds,
  testAngelConnection,
} from './_lib/feeds.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, 'data');

const ALL_UNIVERSE = JSON.parse(fs.readFileSync(path.join(dataDir, 'universe.json'), 'utf8'));
const FUTURES_UNIVERSE = ALL_UNIVERSE.filter((s) => s.fo_eligible);
const FUTURES_SET = new Set(FUTURES_UNIVERSE.map((s) => s.symbol));
const HOLIDAYS = JSON.parse(fs.readFileSync(path.join(dataDir, 'holidays.json'), 'utf8'));
const EVENTS_SEED = JSON.parse(fs.readFileSync(path.join(dataDir, 'events_seed.json'), 'utf8'));

const WATCHLIST_PATH = '/tmp/stock_ai_watchlist.json';

function loadWatchlist() {
  try {
    if (fs.existsSync(WATCHLIST_PATH)) {
      const arr = JSON.parse(fs.readFileSync(WATCHLIST_PATH, 'utf8'));
      if (Array.isArray(arr)) return arr.map((s) => String(s).toUpperCase());
    }
  } catch {
    // ignore
  }
  return ['RELIANCE', 'TCS', 'HDFCBANK', 'TATASTEEL', 'LT'];
}

function saveWatchlist(list) {
  const clean = [...new Set(list.map((s) => String(s).toUpperCase().trim()).filter(Boolean))].sort();
  try {
    fs.writeFileSync(WATCHLIST_PATH, JSON.stringify(clean), 'utf8');
  } catch {
    // ignore
  }
  return clean;
}

function getStockMeta(symbol) {
  const sym = String(symbol || '').toUpperCase().replace('.NS', '').trim();
  return (
    ALL_UNIVERSE.find((s) => s.symbol === sym) || {
      symbol: sym,
      ticker: `${sym}.NS`,
      name: sym,
      sector: 'Diversified',
      cap_category: 'Mid Cap',
      fo_eligible: false,
      lot_size: null,
    }
  );
}

async function mapLimit(items, concurrency, fn) {
  const results = new Array(items.length);
  let idx = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (idx < items.length) {
      const cur = idx++;
      results[cur] = await fn(items[cur], cur);
    }
  });
  await Promise.all(workers);
  return results;
}

function matchesFilters(meta, { cap, sector, search }) {
  if (sector && sector.toUpperCase() !== 'ALL') {
    if ((meta.sector || '').toLowerCase() !== sector.toLowerCase()) return false;
  }
  if (cap && cap.toUpperCase() !== 'ALL') {
    const c = cap.toUpperCase();
    const mc = (meta.cap_category || '').toUpperCase();
    if (c.includes('LARGE') && mc !== 'LARGE CAP') return false;
    if (c.includes('MID') && mc !== 'MID CAP') return false;
    if (c.includes('SMALL') && mc !== 'SMALL CAP') return false;
  }
  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    const cleanQ = q.replace(/[^a-z0-9]/g, '');
    const sym = meta.symbol.toLowerCase();
    const nm = (meta.name || '').toLowerCase();
    const sec = (meta.sector || '').toLowerCase();
    if (!sym.includes(q) && !sym.replace(/[^a-z0-9]/g, '').includes(cleanQ) && !nm.includes(q) && !sec.includes(q)) {
      return false;
    }
  }
  return true;
}

async function enrichRows(metas, { enrich, preset, withRssPerStock = false, provider = 'yfinance', angelCreds = null }) {
  const session = getMarketSessionStatus(HOLIDAYS);
  const ttl = session.cache_ttl_sec;
  // Fetch general live NSE RSS headlines once to match against stocks fast
  const liveGeneralRss = enrich ? await fetchGoogleNewsRss('NSE India stock results work order breaking news', 12) : [];

  return mapLimit(metas, 16, async (meta, idx) => {
    const allowDeepNet = idx < 35;
    const [chart, fund, angelLtp] = await Promise.all([
      enrich ? fetchYahooChart(meta.symbol, ttl) : Promise.resolve(null),
      enrich ? fetchYahooFundamental(meta.symbol, allowDeepNet) : Promise.resolve(emptyFundamentalProfile('skipped')),
      enrich && provider === 'angel_one' && angelCreds ? fetchAngelOneLtp(meta.symbol, angelCreds) : Promise.resolve(null),
    ]);

    const spotOverride = angelLtp?.price || chart?.liveSpot || null;
    const srcLabel = angelLtp?.price ? 'angel_one' : 'yahoo_live';
    const tech = computeTechnicalProfile(chart?.candles || [], meta, spotOverride, srcLabel);

    let ev;
    if (withRssPerStock || (enrich && idx < 10)) {
      ev = await fetchStockEvents(meta.symbol, meta.name, EVENTS_SEED, true);
    } else {
      ev = await fetchStockEvents(meta.symbol, meta.name, EVENTS_SEED, false);
      // Match against live general NSE RSS if headline mentions stock symbol/name
      const symLow = meta.symbol.toLowerCase();
      const hit = liveGeneralRss.find((n) => n.headline.toLowerCase().includes(symLow));
      if (hit) {
        ev = {
          ...ev,
          event_category: hit.category,
          event_sentiment: hit.sentiment,
          latest_event_headline: hit.headline,
          latest_event_date: hit.published_at,
          event_score: Math.min(100, Math.max(ev.event_score || 55, hit.sentiment === 'POSITIVE' ? 78 : 42)),
        };
      }
    }

    const priorityScore = computePriorityScore(
      tech.technical_score,
      fund.fundamental_score,
      ev.event_score,
      preset,
    );
    const totalPoints = computeTotalPoints300(
      tech.technical_score,
      fund.fundamental_score,
      ev.event_score,
    );

    return {
      ...meta,
      ...tech,
      ...fund,
      event_score: ev.event_score,
      event_sentiment: ev.event_sentiment,
      event_category: ev.event_category,
      latest_event_headline: ev.latest_event_headline,
      latest_event_date: ev.latest_event_date,
      news_count: ev.news_count,
      priority_score: priorityScore,
      total_points: totalPoints,
    };
  });
}

async function handleStocksList(query, headers = {}) {
  const universeNorm = ['futures', 'fno', 'fo', '1'].includes(String(query.universe || 'futures').toLowerCase())
    ? 'futures'
    : 'all';
  const pillar = query.pillar || 'all';
  const preset = query.preset || 'balanced';
  const provider = String(query.provider || headers['x-data-provider'] || 'yfinance').toLowerCase();
  const angelCreds = resolveAngelCreds(headers);
  const cap = query.cap || 'ALL';
  const sector = query.sector || 'ALL';
  const signal = query.signal || 'ALL';
  const sentiment = query.sentiment || 'ALL';
  const search = query.search || '';
  const enrich = query.enrich !== 'false';
  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.max(1, Math.min(100, Number(query.limit || 25)));

  const baseList = universeNorm === 'futures' ? FUTURES_UNIVERSE : ALL_UNIVERSE;
  const filteredMeta = baseList.filter((m) => matchesFilters(m, { cap, sector, search }));

  // Live window sized for fast serverless latency while keeping full universe pagination
  const start = (page - 1) * limit;
  const pageMetas = filteredMeta.slice(start, start + limit);

  let rows = await enrichRows(pageMetas, { enrich, preset, provider, angelCreds });

  if (signal && signal.toUpperCase() !== 'ALL') {
    rows = rows.filter((r) => (r.signal || '').toUpperCase() === signal.toUpperCase());
  }
  if (sentiment && sentiment.toUpperCase() !== 'ALL') {
    rows = rows.filter((r) => (r.event_sentiment || '').toUpperCase() === sentiment.toUpperCase());
  }

  const sortSpec = parseMultiSort(query.sort);
  rows = applyMultiSort(rows, sortSpec);

  const sectors = [...new Set(baseList.map((m) => m.sector).filter(Boolean))].sort();

  return {
    universe: universeNorm,
    pillar,
    preset,
    sort: sortSpec,
    page,
    limit,
    total: filteredMeta.length,
    total_universe: filteredMeta.length,
    total_pages: Math.max(1, Math.ceil(filteredMeta.length / limit)),
    universe_counts: { futures: FUTURES_UNIVERSE.length, all: ALL_UNIVERSE.length },
    sectors,
    stocks: rows,
    timestamp: new Date().toISOString(),
  };
}

async function handleStockDetail(symbol, query, headers = {}) {
  const meta = getStockMeta(symbol);
  const preset = query.preset || 'balanced';
  const provider = String(query.provider || headers['x-data-provider'] || 'yfinance').toLowerCase();
  const angelCreds = resolveAngelCreds(headers);
  const session = getMarketSessionStatus(HOLIDAYS);

  const [chart, fundamental, eventsNews, marketOverview, angelLtp] = await Promise.all([
    fetchYahooChart(meta.symbol, session.cache_ttl_sec),
    fetchYahooFundamental(meta.symbol, true),
    fetchStockEvents(meta.symbol, meta.name, EVENTS_SEED, true),
    fetchMarketIndices(HOLIDAYS),
    provider === 'angel_one' && angelCreds ? fetchAngelOneLtp(meta.symbol, angelCreds) : Promise.resolve(null),
  ]);

  const candles = chart?.candles || [];
  const spotOverride = angelLtp?.price || chart?.liveSpot || null;
  const srcLabel = angelLtp?.price ? 'angel_one' : 'yahoo_live';
  const technical = computeTechnicalProfile(candles, meta, spotOverride, srcLabel);
  const priorityScore = computePriorityScore(
    technical.technical_score,
    fundamental.fundamental_score,
    eventsNews.event_score,
    preset,
  );
  const totalPoints = computeTotalPoints300(
    technical.technical_score,
    fundamental.fundamental_score,
    eventsNews.event_score,
  );

  return {
    meta,
    priority_score: priorityScore,
    total_points: totalPoints,
    preset,
    technical,
    fundamental,
    events_news: eventsNews,
    candles: candles.slice(-90),
    market_overview: marketOverview,
    timestamp: new Date().toISOString(),
  };
}

async function handleEventsFeed(query) {
  const universeNorm = ['futures', 'fno', 'fo', '1'].includes(String(query.universe || 'all').toLowerCase())
    ? 'futures'
    : 'all';
  const category = (query.category || 'ALL').toLowerCase();
  const sentiment = (query.sentiment || 'ALL').toUpperCase();
  const search = (query.search || '').trim().toLowerCase();

  const [rss1, rss2] = await Promise.all([
    fetchGoogleNewsRss('NSE stock results earnings work order India', 12),
    fetchGoogleNewsRss('NSE F&O stocks breaking news corporate announcement', 12),
  ]);

  let feed = [
    ...rss1.map((x) => ({ symbol: null, ...x })),
    ...rss2.map((x) => ({ symbol: null, ...x })),
    ...(EVENTS_SEED.latest_events || []).map((ev) => ({
      symbol: ev.symbol,
      company_name: ev.company_name,
      sector: ev.sector,
      headline: ev.headline,
      category: ev.category,
      sentiment: 'POSITIVE',
      published_at: ev.time_period,
      publisher: 'Corporate Events',
      url: '',
      source: 'curated_baseline',
      impact_score: ev.impact_score || 75,
      details: ev.event_details,
    })),
    ...(EVENTS_SEED.stock_news || []).map((nw) => ({
      symbol: nw.symbol,
      company_name: nw.company_name,
      sector: nw.sector,
      headline: nw.headline,
      category: nw.news_type,
      sentiment: String(nw.sentiment || 'NEUTRAL').toUpperCase(),
      published_at: nw.time_period,
      publisher: 'Earnings & News',
      url: '',
      source: 'curated_baseline',
      details: nw.summary,
    })),
  ];

  if (universeNorm === 'futures') {
    feed = feed.filter((i) => !i.symbol || FUTURES_SET.has(i.symbol));
  }
  if (category !== 'all') {
    feed = feed.filter((i) => (i.category || '').toLowerCase().includes(category));
  }
  if (sentiment !== 'ALL') {
    feed = feed.filter((i) => (i.sentiment || '').toUpperCase() === sentiment);
  }
  if (search) {
    feed = feed.filter(
      (i) =>
        (i.symbol || '').toLowerCase().includes(search) ||
        (i.headline || '').toLowerCase().includes(search) ||
        (i.company_name || '').toLowerCase().includes(search),
    );
  }

  return {
    universe: universeNorm,
    total: feed.length,
    events: feed,
    timestamp: new Date().toISOString(),
  };
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,X-Data-Provider,X-Angel-Api-Key,X-Angel-Client-Id,X-Angel-Password,X-Angel-Totp-Secret');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    const parsedUrl = new URL(req.url || '/', 'http://localhost');
    const pathname = parsedUrl.pathname.replace(/\/+$/, '') || '/api';
    const query = Object.fromEntries(parsedUrl.searchParams.entries());
    const angelCreds = resolveAngelCreds(req.headers);

    if (pathname === '/api/health' || pathname === '/api') {
      return res.status(200).json({
        status: 'ok',
        version: '4.0.0-vercel',
        universes: { futures: FUTURES_UNIVERSE.length, all: ALL_UNIVERSE.length },
        angel_one_configured: Boolean(angelCreds),
        session: getMarketSessionStatus(HOLIDAYS),
      });
    }

    if (pathname === '/api/angel/test' && req.method === 'POST') {
      const result = await testAngelConnection(angelCreds);
      return res.status(200).json(result);
    }

    if (pathname === '/api/market') {
      return res.status(200).json(await fetchMarketIndices(HOLIDAYS));
    }

    if (pathname === '/api/stocks') {
      return res.status(200).json(await handleStocksList(query, req.headers));
    }

    if (pathname.startsWith('/api/stocks/')) {
      const sym = decodeURIComponent(pathname.slice('/api/stocks/'.length));
      if (!sym) return res.status(400).json({ detail: 'Symbol required' });
      return res.status(200).json(await handleStockDetail(sym, query, req.headers));
    }

    if (pathname === '/api/events') {
      return res.status(200).json(await handleEventsFeed(query));
    }

    if (pathname === '/api/watchlist') {
      if (req.method === 'POST') {
        const body = await readJsonBody(req);
        const sym = String(body.symbol || '').toUpperCase().trim();
        if (!sym) return res.status(400).json({ detail: 'Symbol required' });
        const list = loadWatchlist();
        if (!list.includes(sym)) list.push(sym);
        return res.status(200).json({ symbols: saveWatchlist(list) });
      }
      const syms = loadWatchlist();
      const metas = syms.map(getStockMeta);
      const stocks = await enrichRows(metas, {
        enrich: true,
        preset: query.preset || 'balanced',
        withRssPerStock: true,
      });
      return res.status(200).json({
        symbols: syms,
        stocks: applyMultiSort(stocks, [{ field: 'priority_score', dir: 'desc' }]),
      });
    }

    if (pathname.startsWith('/api/watchlist/') && req.method === 'DELETE') {
      const sym = decodeURIComponent(pathname.slice('/api/watchlist/'.length)).toUpperCase().trim();
      const updated = saveWatchlist(loadWatchlist().filter((s) => s !== sym));
      return res.status(200).json({ symbols: updated });
    }

    if (pathname === '/api/cache/refresh' && req.method === 'POST') {
      clearAllCaches();
      return res.status(200).json({ status: 'cleared' });
    }

    return res.status(404).json({ detail: `Endpoint not found: ${pathname}` });
  } catch (err) {
    return res.status(500).json({ detail: err?.message || 'Internal server error' });
  }
}
