/**
 * Live Yahoo Finance (v8 Chart + quoteSummary Fundamentals), Angel One SmartAPI, Google News RSS, and NSE Session feeds.
 */
import crypto from 'node:crypto';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36';

// NSE Cash Equity Tokens ported from legacy angel_one_service.py
export const ANGEL_TOKEN_MAP = {
  TATASTEEL: '3499', BEL: '383', RELIANCE: '2885', SBIN: '3045',
  ICICIBANK: '4963', INFY: '1594', TCS: '11536', HDFCBANK: '1333',
  NTPC: '11630', BANKBARODA: '4668', INOXWIND: '17963', TATAMOTORS: '3456',
  BHARTIARTL: '10604', LT: '11483', HAL: '2303', VEDL: '3071',
  COALINDIA: '20374', ONGC: '2475', POWERGRID: '14977', BPCL: '526',
  IOC: '1624', MARUTI: '10999', SUNPHARMA: '3351', TITAN: '3506',
  WIPRO: '3787', JSWSTEEL: '11723', ADANIENT: '25', ADANIPORTS: '15083',
  CIPLA: '694', DRREDDY: '881', EICHERMOT: '910', HEROMOTOCO: '1348',
  DIVISLAB: '10940', APOLLOHOSP: '157', HINDUNILVR: '1394', ITC: '1660',
  KOTAKBANK: '1922', AXISBANK: '5900', ASIANPAINT: '236', HCLTECH: '7229',
  ULTRACEMCO: '11532', BAJAJFINSV: '16675', BAJFINANCE: '317', NESTLEIND: '17963',
  GRASIM: '1232', TATACONSUM: '3432', 'BAJAJ-AUTO': '16669', HINDALCO: '1363',
  INDUSINDBK: '5258', SBILIFE: '21808', HDFCLIFE: '467',
};

function generateTotp(secret) {
  if (!secret) return '';
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = secret.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = '';
  for (const ch of clean) {
    const val = alphabet.indexOf(ch);
    if (val >= 0) bits += val.toString(2).padStart(5, '0');
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  }
  const key = Buffer.from(bytes);
  const counter = Math.floor(Date.now() / 1000 / 30);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1000000).padStart(6, '0');
}

const angelSessions = new Map();

export function resolveAngelCreds(headers = {}) {
  const apiKey = headers['x-angel-api-key'] || process.env.ANGEL_API_KEY || '';
  const clientId = headers['x-angel-client-id'] || process.env.ANGEL_CLIENT_ID || '';
  const password = headers['x-angel-password'] || process.env.ANGEL_PASSWORD || '';
  const totpSecret = headers['x-angel-totp-secret'] || process.env.ANGEL_TOTP_SECRET || '';
  if (!apiKey || !clientId || !password || !totpSecret) return null;
  return { apiKey, clientId, password, totpSecret };
}

async function getAngelJwt(creds) {
  if (!creds) return null;
  const cacheKey = `${creds.clientId}:${creds.apiKey}`;
  const hit = angelSessions.get(cacheKey);
  if (hit && Date.now() < hit.expiry) return hit.jwt;

  const totp = generateTotp(creds.totpSecret);
  if (!totp) return null;
  try {
    const res = await fetchWithTimeout('https://apiconnect.angelbroking.com/rest/secure/angelbroking/user/v1/loginByPassword', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-UserType': 'USER',
        'X-SourceID': 'WEB',
        'X-ClientLocalIP': '127.0.0.1',
        'X-ClientPublicIP': '127.0.0.1',
        'X-MACAddress': '00:00:00:00:00:00',
        'X-PrivateKey': creds.apiKey,
      },
      body: JSON.stringify({ clientcode: creds.clientId, password: creds.password, totp }),
    }, 4500);
    const body = await res.json();
    if (res.ok && body?.status && body?.data?.jwtToken) {
      angelSessions.set(cacheKey, { jwt: body.data.jwtToken, expiry: Date.now() + 20 * 3600 * 1000 });
      return body.data.jwtToken;
    }
  } catch {
    // fallback gracefully to Yahoo
  }
  return null;
}

export async function testAngelConnection(creds) {
  if (!creds) return { ok: false, message: 'Angel One credentials not provided (API Key, Client ID, Password, TOTP Secret).' };
  const jwt = await getAngelJwt(creds);
  if (!jwt) return { ok: false, message: 'Angel One SmartAPI authentication failed — verify credentials & TOTP secret.' };
  return { ok: true, message: `Angel One SmartAPI connected for client ${creds.clientId}` };
}

export async function fetchAngelOneLtp(symbol, creds) {
  if (!creds) return null;
  const sym = symbol.toUpperCase().replace('.NS', '');
  const token = ANGEL_TOKEN_MAP[sym];
  if (!token) return null;
  const jwt = await getAngelJwt(creds);
  if (!jwt) return null;
  try {
    const res = await fetchWithTimeout('https://apiconnect.angelbroking.com/rest/secure/angelbroking/order/v1/getLtpData', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${jwt}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-UserType': 'USER',
        'X-SourceID': 'WEB',
        'X-ClientLocalIP': '127.0.0.1',
        'X-ClientPublicIP': '127.0.0.1',
        'X-MACAddress': '00:00:00:00:00:00',
        'X-PrivateKey': creds.apiKey,
      },
      body: JSON.stringify({ exchange: 'NSE', tradingsymbol: `${sym}-EQ`, symboltoken: token }),
    }, 3500);
    const body = await res.json();
    const ltp = Number(body?.data?.ltp || body?.data?.close || 0);
    if (res.ok && body?.status && ltp > 0) {
      return { price: ltp, source: 'angel_one' };
    }
  } catch {
    // fallback gracefully to Yahoo
  }
  return null;
}

const POSITIVE_KW = [
  'order', 'contract', 'bagged', 'wins', 'won', 'surge', 'jump', 'profit',
  'growth', 'beat', 'record', 'dividend', 'bonus', 'split', 'buyback',
  'upgrade', 'outperform', 'buy rating', 'approval', 'launch', 'expansion',
  'fii', 'acquisition', 'joint venture', 'mou', 'partnership', 'award',
];
const NEGATIVE_KW = [
  'loss', 'fall', 'drop', 'slump', 'decline', 'downgrade', 'penalty',
  'fine', 'probe', 'raid', 'sebi notice', 'margin pressure', 'miss',
  'cut', 'delay', 'default', 'lawsuit', 'warning', 'sell rating', 'weak',
];

const caches = {
  chart: new Map(),
  fund: new Map(),
  news: new Map(),
  indices: null,
  crumb: null,
};

export function clearAllCaches() {
  caches.chart.clear();
  caches.fund.clear();
  caches.news.clear();
  caches.indices = null;
}

export function getMarketSessionStatus(holidaysMap = {}) {
  const now = new Date();
  const istStr = now.toLocaleString('en-GB', { timeZone: 'Asia/Kolkata', hour12: false });
  // Format IST date YYYY-MM-DD and HH:MM
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    weekday: 'short',
  }).formatToParts(now);

  const get = (t) => parts.find((p) => p.type === t)?.value || '';
  const isoDate = `${get('year')}-${get('month')}-${get('day')}`;
  const hh = Number(get('hour'));
  const mm = Number(get('minute'));
  const wd = get('weekday');
  const mins = hh * 60 + mm;

  const holidayName = holidaysMap[isoDate] || null;
  const isWeekend = wd === 'Sat' || wd === 'Sun';
  const isTradingDay = !isWeekend && !holidayName;

  let status = 'CLOSED';
  let isOpen = false;
  let message = 'Market Closed — Showing Last Close (EOD)';

  if (holidayName) {
    status = 'HOLIDAY';
    message = `Market Closed — ${holidayName}`;
  } else if (isWeekend) {
    status = 'CLOSED';
    message = 'Market Closed — Weekend';
  } else if (mins >= 540 && mins < 555) {
    status = 'PRE_OPEN';
    message = 'NSE Pre-Open Session (09:00–09:15 IST)';
  } else if (mins >= 555 && mins <= 930) {
    status = 'LIVE';
    isOpen = true;
    message = 'NSE Live Market Session Active';
  }

  return {
    is_open: isOpen,
    is_trading_day: isTradingDay,
    status,
    data_source: isOpen ? 'live' : 'eod',
    message,
    current_time_ist: `${istStr} IST`,
    open_time: '09:15 IST',
    close_time: '15:30 IST',
    holiday_name: holidayName,
    cache_ttl_sec: isOpen ? 60 : 1800,
  };
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 4500) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
}

export async function fetchYahooChart(symbol, ttlSec = 900) {
  const sym = symbol.toUpperCase().replace('.NS', '');
  const now = Date.now();
  const hit = caches.chart.get(sym);
  if (hit && now - hit.ts < ttlSec * 1000) return hit.data;

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}.NS?range=6mo&interval=1d`;
    const res = await fetchWithTimeout(url, { headers: { 'User-Agent': UA } }, 4500);
    if (!res.ok) return hit?.data || null;
    const json = await res.json();
    const result = json?.chart?.result?.[0];
    if (!result) return hit?.data || null;

    const tsList = result.timestamp || [];
    const quote = result.indicators?.quote?.[0] || {};
    const candles = [];
    for (let i = 0; i < tsList.length; i += 1) {
      const close = quote.close?.[i];
      if (close == null || Number.isNaN(close)) continue;
      candles.push({
        date: new Date(tsList[i] * 1000).toISOString().slice(0, 10),
        open: Number(quote.open?.[i] ?? close),
        high: Number(quote.high?.[i] ?? close),
        low: Number(quote.low?.[i] ?? close),
        close: Number(close),
        volume: Number(quote.volume?.[i] ?? 0),
      });
    }
    const payload = {
      candles,
      liveSpot: result.meta?.regularMarketPrice || null,
    };
    if (candles.length) caches.chart.set(sym, { ts: now, data: payload });
    return payload;
  } catch {
    return hit?.data || null;
  }
}

async function getYahooAuth() {
  const now = Date.now();
  if (caches.crumb && now - caches.crumb.ts < 30 * 60 * 1000) {
    return caches.crumb;
  }
  try {
    const r1 = await fetchWithTimeout('https://fc.yahoo.com', { headers: { 'User-Agent': UA } }, 3500);
    const cookie = (r1.headers.get('set-cookie') || '').split(';')[0];
    const r2 = await fetchWithTimeout('https://query1.finance.yahoo.com/v1/test/getcrumb', {
      headers: { 'User-Agent': UA, Cookie: cookie },
    }, 3500);
    const crumb = (await r2.text()).trim();
    if (crumb && !crumb.includes('<')) {
      caches.crumb = { ts: now, cookie, crumb };
      return caches.crumb;
    }
  } catch {
    // ignore crumb errors
  }
  return null;
}

const r2 = (v, d = 2) => {
  if (v == null || Number.isNaN(v) || !Number.isFinite(v)) return null;
  const p = 10 ** d;
  return Math.round(v * p) / p;
};

const pctRatio = (v) => {
  if (v == null || Number.isNaN(v)) return null;
  return v >= -2.5 && v <= 2.5 ? r2(v * 100, 2) : r2(v, 2);
};

export function emptyFundamentalProfile(status = 'unavailable') {
  return {
    fundamental_available: false,
    market_cap_cr: null,
    pe_ratio: null,
    pb_ratio: null,
    roe_pct: null,
    roa_pct: null,
    op_margin_pct: null,
    debt_to_equity: null,
    sales_growth_pct: null,
    profit_growth_pct: null,
    eps: null,
    dividend_yield_pct: null,
    book_value: null,
    promoter_holding_pct: null,
    inst_holding_pct: null,
    fundamental_score: null,
    fundamental_grade: 'N/A',
    fundamental_reasons: ['Fundamental metrics fetch pending or unavailable'],
    fundamental_source: status,
  };
}

export async function fetchYahooFundamental(symbol, allowNetwork = true) {
  const sym = symbol.toUpperCase().replace('.NS', '');
  const now = Date.now();
  const hit = caches.fund.get(sym);
  if (hit && now - hit.ts < 24 * 3600 * 1000) return hit.data;
  if (!allowNetwork) return emptyFundamentalProfile('cached_miss');

  try {
    const auth = await getYahooAuth();
    if (!auth) return emptyFundamentalProfile('auth_unavailable');

    const url = `https://query1.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(sym)}.NS?modules=financialData,defaultKeyStatistics,summaryDetail&crumb=${encodeURIComponent(auth.crumb)}`;
    const res = await fetchWithTimeout(url, {
      headers: { 'User-Agent': UA, Cookie: auth.cookie },
    }, 4500);
    if (!res.ok) return emptyFundamentalProfile('unavailable');
    const json = await res.json();
    const resObj = json?.quoteSummary?.result?.[0];
    if (!resObj) return emptyFundamentalProfile('unavailable');

    const fd = resObj.financialData || {};
    const ks = resObj.defaultKeyStatistics || {};
    const sd = resObj.summaryDetail || {};

    const mcapRaw = sd.marketCap?.raw ?? null;
    const mcapCr = mcapRaw ? Math.round(mcapRaw / 1e7) : null;
    const pe = r2(sd.trailingPE?.raw ?? ks.forwardPE?.raw);
    const pb = r2(ks.priceToBook?.raw);
    const roe = pctRatio(fd.returnOnEquity?.raw);
    const roa = pctRatio(fd.returnOnAssets?.raw);
    const opMargin = pctRatio(fd.operatingMargins?.raw);
    const deRaw = fd.debtToEquity?.raw ?? null;
    const de = deRaw == null ? null : deRaw > 5 ? r2(deRaw / 100, 2) : r2(deRaw, 2);
    const revGrowth = pctRatio(fd.revenueGrowth?.raw);
    const earnGrowth = pctRatio(fd.earningsGrowth?.raw ?? ks.earningsQuarterlyGrowth?.raw);
    const eps = r2(ks.trailingEps?.raw);
    const divRaw = sd.dividendYield?.raw ?? null;
    const divYield = divRaw == null ? null : divRaw > 0 && divRaw < 0.2 ? r2(divRaw * 100, 2) : r2(divRaw, 2);
    const bookValue = r2(ks.bookValue?.raw);
    const promoterPct = pctRatio(ks.heldPercentInsiders?.raw);
    const instPct = pctRatio(ks.heldPercentInstitutions?.raw);

    let score = 35;
    const reasons = [];
    if (roe != null) {
      if (roe >= 20) { score += 18; reasons.push(`High ROE of ${roe.toFixed(1)}% (>=20%)`); }
      else if (roe >= 14) { score += 12; reasons.push(`Solid ROE of ${roe.toFixed(1)}%`); }
      else if (roe < 6) { score -= 10; reasons.push(`Low ROE (${roe.toFixed(1)}%)`); }
    }
    if (de != null) {
      if (de <= 0.3) { score += 12; reasons.push(`Low leverage (D/E ${de.toFixed(2)})`); }
      else if (de <= 0.8) score += 6;
      else if (de > 1.5) { score -= 10; reasons.push(`Elevated debt (D/E ${de.toFixed(2)})`); }
    }
    if (pe != null && pe > 0) {
      if (pe <= 20) { score += 12; reasons.push(`Reasonable valuation at P/E ${pe.toFixed(1)}x`); }
      else if (pe <= 35) score += 6;
      else if (pe > 65) { score -= 8; reasons.push(`Rich valuation (P/E ${pe.toFixed(1)}x)`); }
    }
    if (pb != null && pb > 0 && pb <= 4) score += 5;
    if (revGrowth != null) {
      if (revGrowth >= 15) { score += 10; reasons.push(`Strong revenue growth +${revGrowth.toFixed(1)}% YoY`); }
      else if (revGrowth >= 8) score += 5;
      else if (revGrowth < 0) score -= 6;
    }
    if (earnGrowth != null) {
      if (earnGrowth >= 18) { score += 10; reasons.push(`Earnings expansion +${earnGrowth.toFixed(1)}% YoY`); }
      else if (earnGrowth >= 8) score += 5;
      else if (earnGrowth < -10) score -= 8;
    }
    if (opMargin != null && opMargin >= 15) score += 5;
    if (divYield != null && divYield >= 1.5) score += 3;

    const fundScore = Math.max(0, Math.min(100, Math.round(score)));
    const grade = fundScore >= 75 ? 'Strong' : fundScore >= 55 ? 'Healthy' : fundScore >= 38 ? 'Moderate' : 'Weak';

    const profile = {
      fundamental_available: true,
      market_cap_cr: mcapCr,
      pe_ratio: pe,
      pb_ratio: pb,
      roe_pct: roe,
      roa_pct: roa,
      op_margin_pct: opMargin,
      debt_to_equity: de,
      sales_growth_pct: revGrowth,
      profit_growth_pct: earnGrowth,
      eps,
      dividend_yield_pct: divYield,
      book_value: bookValue,
      promoter_holding_pct: promoterPct,
      inst_holding_pct: instPct,
      fundamental_score: fundScore,
      fundamental_grade: grade,
      fundamental_reasons: reasons.length ? reasons : ['Standard fundamental ratios within sector range'],
      fundamental_source: 'yahoo_live',
    };
    caches.fund.set(sym, { ts: now, data: profile });
    return profile;
  } catch {
    return emptyFundamentalProfile('unavailable');
  }
}

export function classifyHeadline(title = '') {
  const low = title.toLowerCase();
  let category = 'Market News';
  if (/order|contract|bagged|project|epc/.test(low)) category = 'Work Order / Contract';
  else if (/q1|q2|q3|q4|results|profit|revenue|earnings|pat|ebitda/.test(low)) category = 'Earnings / Results';
  else if (/dividend|bonus|split|buyback|board meeting|agm/.test(low)) category = 'Corporate Action';
  else if (/fii|dii|stake|block deal|promoter|mutual fund/.test(low)) category = 'Institutional Flow';
  else if (/rbi|sebi|govt|policy|penalty|approval|fda/.test(low)) category = 'Regulatory / Policy';

  const pos = POSITIVE_KW.filter((k) => low.includes(k)).length;
  const neg = NEGATIVE_KW.filter((k) => low.includes(k)).length;
  if (pos > neg) return { category, sentiment: 'POSITIVE', delta: Math.min(25, 10 + pos * 5) };
  if (neg > pos) return { category, sentiment: 'NEGATIVE', delta: -Math.min(25, 10 + neg * 5) };
  return { category, sentiment: 'NEUTRAL', delta: 2 };
}

function decodeXml(str = '') {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

export async function fetchGoogleNewsRss(query, limit = 6) {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-IN&gl=IN&ceid=IN:en`;
  try {
    const res = await fetchWithTimeout(url, { headers: { 'User-Agent': UA } }, 4000);
    if (!res.ok) return [];
    const xml = await res.text();
    const items = [];
    const matches = xml.matchAll(/<item>([\s\S]*?)<\/item>/g);
    for (const m of matches) {
      if (items.length >= limit) break;
      const block = m[1];
      const title = decodeXml((block.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '');
      const link = decodeXml((block.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || '');
      const pubDate = decodeXml((block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || '');
      const source = decodeXml((block.match(/<source[^>]*>([\s\S]*?)<\/source>/) || [])[1] || 'Google News');
      if (!title) continue;
      const cls = classifyHeadline(title);
      items.push({
        headline: title,
        category: cls.category,
        sentiment: cls.sentiment,
        published_at: pubDate,
        publisher: source,
        url: link,
        source: 'live_rss',
      });
    }
    return items;
  } catch {
    return [];
  }
}

export async function fetchStockEvents(symbol, name, eventsSeed, allowNetwork = true) {
  const sym = symbol.toUpperCase().replace('.NS', '');
  const now = Date.now();
  const hit = caches.news.get(sym);
  if (hit && now - hit.ts < 15 * 60 * 1000) return hit.data;

  let articles = [];
  if (allowNetwork) {
    const q = name ? `"${sym}" OR "${name}" NSE stock` : `${sym} NSE share news`;
    articles = await fetchGoogleNewsRss(q, 5);
  }

  if (!articles.length && eventsSeed) {
    for (const ev of eventsSeed.latest_events || []) {
      if ((ev.symbol || '').toUpperCase() === sym) {
        articles.push({
          headline: ev.headline,
          category: ev.category || 'Corporate Event',
          sentiment: 'POSITIVE',
          published_at: ev.time_period || 'Recent',
          publisher: 'Corporate Catalyst Archive',
          url: '',
          source: 'curated_baseline',
          details: ev.event_details,
        });
      }
    }
    for (const nw of eventsSeed.stock_news || []) {
      if ((nw.symbol || '').toUpperCase() === sym) {
        articles.push({
          headline: nw.headline,
          category: nw.news_type || 'Stock News',
          sentiment: String(nw.sentiment || 'NEUTRAL').toUpperCase(),
          published_at: nw.time_period || 'Recent',
          publisher: 'Earnings & News Archive',
          url: '',
          source: 'curated_baseline',
          details: nw.summary,
        });
      }
    }
  }

  let score = 50;
  for (const a of articles.slice(0, 5)) {
    score += classifyHeadline(a.headline).delta;
  }
  if (articles.length && articles[0].source === 'live_rss') score += 5;

  const top = articles[0];
  const eventScore = top ? Math.max(0, Math.min(100, score)) : 45;
  const profile = {
    event_score: eventScore,
    event_sentiment: top ? top.sentiment : 'NEUTRAL',
    event_category: top ? top.category : 'No Major Catalyst',
    latest_event_headline: top ? top.headline : `No major breaking news for ${sym} in latest feed`,
    latest_event_date: top ? top.published_at : '—',
    news_count: articles.length,
    events_list: articles,
  };
  caches.news.set(sym, { ts: now, data: profile });
  return profile;
}

export async function fetchMarketIndices(holidaysMap) {
  const now = Date.now();
  const session = getMarketSessionStatus(holidaysMap);
  if (caches.indices && now - caches.indices.ts < session.cache_ttl_sec * 1000) {
    return { ...caches.indices.data, session };
  }

  const fetchIdx = async (ticker) => {
    try {
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?range=5d&interval=1d`;
      const res = await fetchWithTimeout(url, { headers: { 'User-Agent': UA } }, 4000);
      if (!res.ok) return null;
      const json = await res.json();
      const r = json?.chart?.result?.[0];
      const closes = (r?.indicators?.quote?.[0]?.close || []).filter((x) => x != null);
      if (!closes.length) return null;
      const last = r.meta?.regularMarketPrice || closes[closes.length - 1];
      const prev = closes.length >= 2 ? closes[closes.length - 2] : last;
      return { price: r2(last, 2), chgPct: prev ? r2(((last - prev) / prev) * 100, 2) : 0 };
    } catch {
      return null;
    }
  };

  const [nifty, bank, vix] = await Promise.all([
    fetchIdx('^NSEI'),
    fetchIdx('^NSEBANK'),
    fetchIdx('^INDIAVIX'),
  ]);

  const data = {
    nifty_price: nifty?.price ?? null,
    nifty_change_pct: nifty?.chgPct ?? null,
    banknifty_price: bank?.price ?? null,
    banknifty_change_pct: bank?.chgPct ?? null,
    vix: vix?.price ?? null,
    vix_safe: vix?.price != null ? vix.price < 20 : true,
    market_trend:
      nifty?.chgPct != null
        ? nifty.chgPct >= 0.25 ? 'bullish' : nifty.chgPct <= -0.25 ? 'bearish' : 'neutral'
        : 'neutral',
    angel_one_configured: Boolean(process.env.ANGEL_API_KEY && process.env.ANGEL_CLIENT_ID),
    session,
  };
  caches.indices = { ts: now, data };
  return data;
}
