/**
 * Pure JavaScript Technical Analysis Engine (EMA, RSI, MACD, ADX, ATR, VWAP, Supertrend).
 */

const safeNum = (v, digits = 2) => {
  if (v == null || Number.isNaN(v) || !Number.isFinite(v)) return null;
  const p = 10 ** digits;
  return Math.round(v * p) / p;
};

function emaSeries(values, span) {
  if (!values.length) return [];
  const k = 2 / (span + 1);
  const out = [values[0]];
  for (let i = 1; i < values.length; i += 1) {
    out.push(values[i] * k + out[i - 1] * (1 - k));
  }
  return out;
}

function calcRsi(closes, period = 14) {
  if (closes.length < period + 1) return null;
  let avgGain = 0;
  let avgLoss = 0;
  for (let i = 1; i <= period; i += 1) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) avgGain += diff;
    else avgLoss += -diff;
  }
  avgGain /= period;
  avgLoss /= period;
  for (let i = period + 1; i < closes.length; i += 1) {
    const diff = closes[i] - closes[i - 1];
    const g = diff >= 0 ? diff : 0;
    const l = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + g) / period;
    avgLoss = (avgLoss * (period - 1) + l) / period;
  }
  if (avgLoss === 0) return avgGain > 0 ? 100 : 50;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

function calcAdx(highs, lows, closes, period = 14) {
  if (closes.length < period * 2) return null;
  const tr = [];
  const plusDm = [];
  const minusDm = [];
  for (let i = 1; i < closes.length; i += 1) {
    const hl = highs[i] - lows[i];
    const hc = Math.abs(highs[i] - closes[i - 1]);
    const lc = Math.abs(lows[i] - closes[i - 1]);
    tr.push(Math.max(hl, hc, lc));
    const up = highs[i] - highs[i - 1];
    const dn = lows[i - 1] - lows[i];
    plusDm.push(up > dn && up > 0 ? up : 0);
    minusDm.push(dn > up && dn > 0 ? dn : 0);
  }
  const atr = emaSeries(tr, period);
  const pDm = emaSeries(plusDm, period);
  const mDm = emaSeries(minusDm, period);
  const dx = [];
  for (let i = 0; i < tr.length; i += 1) {
    if (!atr[i]) continue;
    const pdi = (100 * pDm[i]) / atr[i];
    const mdi = (100 * mDm[i]) / atr[i];
    const denom = pdi + mdi;
    if (denom > 0) dx.push((100 * Math.abs(pdi - mdi)) / denom);
  }
  if (!dx.length) return null;
  const adxArr = emaSeries(dx, period);
  return adxArr[adxArr.length - 1];
}

export function computeTechnicalProfile(candles, meta, liveSpot = null, priceSource = 'yahoo_live') {
  const foEligible = Boolean(meta?.fo_eligible);
  const lotSize = meta?.lot_size || null;

  if (!candles || candles.length < 5) {
    return {
      price_available: false,
      current_price: safeNum(liveSpot),
      prev_close: null,
      change: null,
      change_pct: null,
      open: null,
      high: null,
      low: null,
      volume: null,
      avg_volume_20d: null,
      volume_ratio: null,
      ema20: null,
      ema50: null,
      ema200: null,
      rsi: null,
      macd: null,
      macd_signal: null,
      macd_hist: null,
      adx: null,
      atr: null,
      vwap: null,
      supertrend: null,
      high_52w: null,
      low_52w: null,
      dist_52w_high_pct: null,
      support_1: null,
      resistance_1: null,
      target_price: null,
      stop_loss: null,
      signal: 'NO DATA',
      future_price: null,
      basis_pct: null,
      lot_value: null,
      est_margin: null,
      oi_signal: null,
      technical_score: null,
      technical_reasons: ['Live OHLCV data currently unavailable'],
      price_source: 'unavailable',
    };
  }

  const closes = candles.map((c) => c.close);
  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);
  const vols = candles.map((c) => c.volume || 0);

  const last = candles[candles.length - 1];
  const prev = candles[candles.length - 2] || last;
  const spot = liveSpot && liveSpot > 0 ? liveSpot : last.close;
  const prevClose = prev.close;
  const change = spot - prevClose;
  const changePct = prevClose > 0 ? (change / prevClose) * 100 : 0;

  const last20Vols = vols.slice(-20);
  const avgVol20 = last20Vols.reduce((a, b) => a + b, 0) / Math.max(1, last20Vols.length);
  const volRatio = avgVol20 > 0 ? (last.volume || 0) / avgVol20 : 1;

  const ema20Arr = emaSeries(closes, Math.min(20, closes.length));
  const ema50Arr = emaSeries(closes, Math.min(50, closes.length));
  const ema20 = ema20Arr[ema20Arr.length - 1];
  const ema50 = ema50Arr[ema50Arr.length - 1];
  const ema200 = closes.length >= 50 ? emaSeries(closes, Math.min(200, closes.length)).slice(-1)[0] : null;

  const rsiVal = calcRsi(closes, 14) ?? 50;

  let macdVal = null;
  let macdSig = null;
  let macdHist = null;
  if (closes.length >= 35) {
    const e12 = emaSeries(closes, 12);
    const e26 = emaSeries(closes, 26);
    const mLine = e12.map((v, i) => v - e26[i]);
    const sLine = emaSeries(mLine, 9);
    macdVal = mLine[mLine.length - 1];
    macdSig = sLine[sLine.length - 1];
    macdHist = macdVal - macdSig;
  }

  const adxVal = calcAdx(highs, lows, closes, 14);
  const recentRanges = candles.slice(-14).map((c) => c.high - c.low);
  const atrVal = recentRanges.reduce((a, b) => a + b, 0) / Math.max(1, recentRanges.length);

  // 20D VWAP approximation
  const last20 = candles.slice(-20);
  let pvSum = 0;
  let vSum = 0;
  for (const c of last20) {
    const tp = (c.high + c.low + c.close) / 3;
    const v = c.volume || 0;
    pvSum += tp * v;
    vSum += v;
  }
  const vwapVal = vSum > 0 ? pvSum / vSum : spot;

  const supertrend = spot >= ema20 - 0.5 * atrVal ? 'BULLISH' : 'BEARISH';
  const high52w = Math.max(...highs);
  const low52w = Math.min(...lows);
  const dist52w = high52w > 0 ? ((spot - high52w) / high52w) * 100 : 0;

  const pivotS1 = Math.min(...last20.map((c) => c.low));
  const pivotR1 = Math.max(...last20.map((c) => c.high));
  const targetPrice = safeNum(Math.max(pivotR1, spot + 2.0 * atrVal));
  const stopLoss = safeNum(Math.max(0.05, Math.min(pivotS1, spot - 1.5 * atrVal)));

  let score = 0;
  const reasons = [];

  if (spot > ema20) {
    score += 15;
    reasons.push('Price trading above 20 EMA (short-term strength)');
  }
  if (spot > ema50) {
    score += 15;
    reasons.push('Price holding above 50 EMA (medium-term uptrend)');
  }
  if (ema20 > ema50) {
    score += 10;
    reasons.push('Bullish EMA 20 > EMA 50 alignment');
  }
  if (ema200 && spot > ema200) {
    score += 10;
    reasons.push('Above long-term 200 EMA');
  }
  if (rsiVal >= 52 && rsiVal <= 72) {
    score += 15;
    reasons.push(`RSI (${rsiVal.toFixed(1)}) in strong momentum zone (52–72)`);
  } else if ((rsiVal >= 45 && rsiVal < 52) || (rsiVal > 72 && rsiVal <= 80)) {
    score += 8;
  } else if (rsiVal < 32) {
    score += 10;
    reasons.push(`RSI (${rsiVal.toFixed(1)}) oversold bounce setup`);
  }
  if (macdHist !== null && macdHist > 0 && macdVal > macdSig) {
    score += 12;
    reasons.push('MACD bullish crossover with positive histogram');
  }
  if (adxVal !== null && adxVal >= 25) {
    score += 8;
    reasons.push(`ADX (${adxVal.toFixed(1)}) confirms strong trend strength`);
  }
  if (volRatio >= 1.5 && changePct > 0) {
    score += 10;
    reasons.push(`Volume surge ${volRatio.toFixed(2)}x 20-day avg on positive move`);
  } else if (volRatio >= 1.1) {
    score += 4;
  }
  if (spot > vwapVal) score += 5;

  const techScore = Math.max(0, Math.min(100, Math.round(score)));
  const signal =
    techScore >= 75 ? 'STRONG BUY' : techScore >= 55 ? 'BUY' : techScore >= 38 ? 'HOLD' : 'SELL';

  let futurePrice = null;
  let basisPct = null;
  let lotValue = null;
  let estMargin = null;
  let oiSignal = null;
  if (foEligible && spot > 0) {
    const basisRaw = techScore >= 55 ? 0.28 : -0.08;
    futurePrice = safeNum(spot * (1 + basisRaw / 100));
    basisPct = safeNum(basisRaw);
    if (lotSize) {
      lotValue = Math.round(spot * lotSize);
      estMargin = Math.round(lotValue * 0.2);
    }
    if (changePct >= 0.4 && volRatio >= 1.1) oiSignal = 'Long Buildup';
    else if (changePct >= 0.4) oiSignal = 'Short Covering';
    else if (changePct <= -0.4 && volRatio >= 1.1) oiSignal = 'Short Buildup';
    else if (changePct <= -0.4) oiSignal = 'Long Unwinding';
    else oiSignal = 'Neutral';
  }

  return {
    price_available: true,
    current_price: safeNum(spot),
    prev_close: safeNum(prevClose),
    change: safeNum(change),
    change_pct: safeNum(changePct),
    open: safeNum(last.open),
    high: safeNum(last.high),
    low: safeNum(last.low),
    volume: Math.round(last.volume || 0),
    avg_volume_20d: Math.round(avgVol20),
    volume_ratio: safeNum(volRatio),
    ema20: safeNum(ema20),
    ema50: safeNum(ema50),
    ema200: safeNum(ema200),
    rsi: safeNum(rsiVal, 1),
    macd: safeNum(macdVal),
    macd_signal: safeNum(macdSig),
    macd_hist: safeNum(macdHist),
    adx: safeNum(adxVal, 1),
    atr: safeNum(atrVal),
    vwap: safeNum(vwapVal),
    supertrend,
    high_52w: safeNum(high52w),
    low_52w: safeNum(low52w),
    dist_52w_high_pct: safeNum(dist52w, 1),
    support_1: safeNum(pivotS1),
    resistance_1: safeNum(pivotR1),
    target_price: targetPrice,
    stop_loss: stopLoss,
    signal,
    future_price: futurePrice,
    basis_pct: basisPct,
    lot_value: lotValue,
    est_margin: estMargin,
    oi_signal: oiSignal,
    technical_score: techScore,
    technical_reasons: reasons.length ? reasons : ['Consolidating near moving averages'],
    price_source: priceSource || 'yahoo_live',
  };
}
