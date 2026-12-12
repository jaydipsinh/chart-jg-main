/**
 * Composite Priority Score & Multi-Column Priority Sorting Engine.
 */

export const WEIGHT_PRESETS = {
  balanced: [40, 35, 25],
  technical_first: [60, 20, 20],
  fundamental_first: [20, 60, 20],
  event_driven: [25, 20, 55],
};

const ALLOWED_FIELDS = new Set([
  'total_points',
  'priority_score',
  'technical_score',
  'fundamental_score',
  'event_score',
  'current_price',
  'change_pct',
  'rsi',
  'volume_ratio',
  'adx',
  'market_cap_cr',
  'pe_ratio',
  'pb_ratio',
  'roe_pct',
  'debt_to_equity',
  'sales_growth_pct',
  'profit_growth_pct',
  'dividend_yield_pct',
  'lot_size',
  'basis_pct',
  'symbol',
  'name',
  'sector',
]);

export function computePriorityScore(
  techScore,
  fundScore,
  eventScore,
  preset = 'balanced',
  wTech = null,
  wFund = null,
  wEvent = null,
) {
  const [pt, pf, pe] = WEIGHT_PRESETS[preset] || WEIGHT_PRESETS.balanced;
  const wt = wTech == null ? pt : Math.max(0, wTech);
  const wf = wFund == null ? pf : Math.max(0, wFund);
  const we = wEvent == null ? pe : Math.max(0, wEvent);

  const terms = [];
  if (techScore != null && wt > 0) terms.push([Number(techScore), wt]);
  if (fundScore != null && wf > 0) terms.push([Number(fundScore), wf]);
  if (eventScore != null && we > 0) terms.push([Number(eventScore), we]);

  if (!terms.length) return null;
  const totalW = terms.reduce((acc, [, w]) => acc + w, 0);
  if (totalW <= 0) return null;
  const score = terms.reduce((acc, [v, w]) => acc + v * w, 0) / totalW;
  return Math.round(score * 10) / 10;
}

export function computeTotalPoints300(techScore, fundScore, eventScore) {
  if (techScore == null && fundScore == null && eventScore == null) return null;
  const t = techScore != null ? Number(techScore) : 0;
  const f = fundScore != null ? Number(fundScore) : 0;
  const e = eventScore != null ? Number(eventScore) : 0;
  return Math.round((t + f + e) * 10) / 10;
}

export function parseMultiSort(sortParam) {
  if (!sortParam || !String(sortParam).trim()) {
    return [
      { field: 'priority_score', dir: 'desc' },
      { field: 'technical_score', dir: 'desc' },
      { field: 'fundamental_score', dir: 'desc' },
    ];
  }
  const out = [];
  for (const part of String(sortParam).split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const [rawField, rawDir] = trimmed.split(':');
    const field = (rawField || '').trim();
    const dir = (rawDir || 'desc').trim().toLowerCase() === 'asc' ? 'asc' : 'desc';
    if (ALLOWED_FIELDS.has(field)) {
      out.push({ field, dir });
    }
  }
  return out.length ? out : [{ field: 'priority_score', dir: 'desc' }];
}

export function applyMultiSort(rows, sortSpec) {
  return [...rows].sort((a, b) => {
    for (const { field, dir } of sortSpec) {
      const av = a[field];
      const bv = b[field];
      const aNull = av == null;
      const bNull = bv == null;
      if (aNull && bNull) continue;
      if (aNull) return 1; // keep nulls at bottom
      if (bNull) return -1;

      let cmp = 0;
      if (typeof av === 'string' && typeof bv === 'string') {
        cmp = av.toLowerCase().localeCompare(bv.toLowerCase());
      } else {
        cmp = av < bv ? -1 : av > bv ? 1 : 0;
      }
      if (cmp !== 0) return dir === 'desc' ? -cmp : cmp;
    }
    return 0;
  });
}
