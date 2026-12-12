import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  Grid,
  IconButton,
  LinearProgress,
  Paper,
  Stack,
  Tab,
  Tabs,
  Typography,
} from '@mui/material';
import {
  AccountBalance,
  ArrowBack,
  CandlestickChart,
  CheckCircle,
  Dashboard as DashboardIcon,
  EventAvailable,
  OpenInNew,
  Refresh,
  Star,
  StarBorder,
} from '@mui/icons-material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  addToWatchlist,
  fetchStockDetail,
  fetchWatchlist,
  removeFromWatchlist,
} from '../services/api';
import { useAppSelector } from '../store/hooks';

const MetricTile: React.FC<{ label: string; value: string; color?: string }> = ({
  label,
  value,
  color,
}) => (
  <Paper variant="outlined" sx={{ p: 1.25, borderRadius: 2 }}>
    <Typography variant="caption" color="text.secondary" fontWeight={700} display="block">
      {label}
    </Typography>
    <Typography fontWeight={800} fontSize={14.5} color={color || 'text.primary'} mt={0.25}>
      {value}
    </Typography>
  </Paper>
);

const fmt = (val: number | null | undefined, digits = 2, prefix = '', suffix = ''): string =>
  val == null
    ? '—'
    : `${prefix}${val.toLocaleString('en-IN', { maximumFractionDigits: digits })}${suffix}`;

export default function StockDetail() {
  const { symbol = 'RELIANCE' } = useParams<{ symbol: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const preset = useAppSelector((s) => s.ui.preset);
  const [tab, setTab] = useState(0);

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['stock-360', symbol, preset],
    queryFn: () => fetchStockDetail(symbol, preset),
    staleTime: 60_000,
  });

  const { data: wlData } = useQuery({
    queryKey: ['watchlist-symbols'],
    queryFn: () => fetchWatchlist(preset),
  });

  const isWatchlisted = useMemo(
    () => new Set(wlData?.symbols || []).has(symbol.toUpperCase()),
    [wlData, symbol],
  );

  const watchMut = useMutation({
    mutationFn: async () => {
      if (isWatchlisted) await removeFromWatchlist(symbol);
      else await addToWatchlist(symbol);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['watchlist-symbols'] }),
  });

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error || !data) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error" sx={{ mb: 2 }}>
          {(error as Error)?.message || `Failed to load 360° stock details for ${symbol}.`}
        </Alert>
        <Button startIcon={<ArrowBack />} onClick={() => navigate(-1)}>
          Go Back
        </Button>
      </Box>
    );
  }

  const { meta, priority_score, technical: t, fundamental: f, events_news: ev, candles } = data;
  const computedTotal300 =
    data.total_points ??
    ((t.technical_score ?? 0) + (f.fundamental_score ?? 0) + (ev.event_score ?? 0));

  return (
    <Box>
      {/* Top Action Bar */}
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
        <Button startIcon={<ArrowBack />} onClick={() => navigate(-1)} variant="text">
          Back to Screener
        </Button>
        <Button startIcon={<Refresh />} onClick={() => refetch()} disabled={isFetching} variant="outlined" size="small">
          Refresh Live Data
        </Button>
      </Stack>

      {/* Hero Summary Card */}
      <Paper sx={{ p: 2.5, mb: 2.5, borderRadius: 3 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} md={5}>
            <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap">
              <Typography variant="h4" fontWeight={900}>
                {meta.symbol}
              </Typography>
              <IconButton onClick={() => watchMut.mutate()} color={isWatchlisted ? 'warning' : 'default'}>
                {isWatchlisted ? <Star /> : <StarBorder />}
              </IconButton>
              <Chip label={meta.sector} size="small" variant="outlined" />
              <Chip label={meta.cap_category} size="small" variant="outlined" />
              {meta.fo_eligible && (
                <Chip
                  label={`F&O • Lot ${meta.lot_size?.toLocaleString('en-IN')}`}
                  size="small"
                  color="info"
                  sx={{ fontWeight: 800 }}
                />
              )}
            </Stack>
            <Typography variant="body1" color="text.secondary" mt={0.5}>
              {meta.name}
            </Typography>

            <Stack direction="row" alignItems="baseline" spacing={1.5} mt={1.5} flexWrap="wrap">
              <Typography variant="h4" fontWeight={900}>
                {fmt(t.current_price, 2, '₹')}
              </Typography>
              <Typography
                variant="h6"
                fontWeight={800}
                color={(t.change_pct ?? 0) >= 0 ? 'success.main' : 'error.main'}
              >
                {t.change != null ? `${t.change >= 0 ? '+' : ''}${t.change.toFixed(2)}` : '—'} (
                {t.change_pct != null ? `${t.change_pct >= 0 ? '+' : ''}${t.change_pct.toFixed(2)}%` : '—'})
              </Typography>
              <Chip label={`Source: ${t.price_source || 'yfinance'}`} size="small" variant="outlined" />
            </Stack>
          </Grid>

          <Grid item xs={12} md={7}>
            <Grid container spacing={1}>
              <Grid item xs={6} sm={2.4 as any}>
                <Paper variant="outlined" sx={{ p: 1.25, textAlign: 'center', borderColor: 'secondary.main', bgcolor: 'rgba(124,77,255,0.08)' }}>
                  <Typography variant="caption" fontWeight={800} color="text.secondary">
                    TOTAL /300
                  </Typography>
                  <Typography variant="h5" fontWeight={900} color="secondary.main">
                    {Math.round(computedTotal300)}
                  </Typography>
                </Paper>
              </Grid>
              <Grid item xs={6} sm={2.4 as any}>
                <Paper variant="outlined" sx={{ p: 1.25, textAlign: 'center', borderColor: 'primary.main' }}>
                  <Typography variant="caption" fontWeight={800} color="text.secondary">
                    PRIORITY /100
                  </Typography>
                  <Typography variant="h5" fontWeight={900} color="primary.main">
                    {priority_score != null ? priority_score.toFixed(0) : '—'}
                  </Typography>
                </Paper>
              </Grid>
              <Grid item xs={4} sm={2.4 as any}>
                <Paper variant="outlined" sx={{ p: 1.25, textAlign: 'center' }}>
                  <Typography variant="caption" fontWeight={800} color="text.secondary">
                    TECH /100
                  </Typography>
                  <Typography variant="h5" fontWeight={900} color="success.main">
                    {t.technical_score ?? '—'}
                  </Typography>
                </Paper>
              </Grid>
              <Grid item xs={4} sm={2.4 as any}>
                <Paper variant="outlined" sx={{ p: 1.25, textAlign: 'center' }}>
                  <Typography variant="caption" fontWeight={800} color="text.secondary">
                    FUND /100
                  </Typography>
                  <Typography variant="h5" fontWeight={900} color="info.main">
                    {f.fundamental_score ?? '—'}
                  </Typography>
                </Paper>
              </Grid>
              <Grid item xs={4} sm={2.4 as any}>
                <Paper variant="outlined" sx={{ p: 1.25, textAlign: 'center' }}>
                  <Typography variant="caption" fontWeight={800} color="text.secondary">
                    EVENT /100
                  </Typography>
                  <Typography variant="h5" fontWeight={900} color="warning.main">
                    {ev.event_score ?? '—'}
                  </Typography>
                </Paper>
              </Grid>
            </Grid>
          </Grid>
        </Grid>
      </Paper>

      {/* Navigation Tabs */}
      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto" sx={{ mb: 2 }}>
        <Tab icon={<DashboardIcon />} iconPosition="start" label="All-in-One Summary (300 Pts)" sx={{ fontWeight: 800 }} />
        <Tab icon={<CandlestickChart />} iconPosition="start" label={`Technical (${t.technical_score ?? 0}/100)`} sx={{ fontWeight: 800 }} />
        <Tab icon={<AccountBalance />} iconPosition="start" label={`Fundamental (${f.fundamental_score ?? 0}/100)`} sx={{ fontWeight: 800 }} />
        <Tab
          icon={<EventAvailable />}
          iconPosition="start"
          label={`Events & News (${ev.event_score ?? 0}/100)`}
          sx={{ fontWeight: 800 }}
        />
      </Tabs>

      {/* TAB 0: ALL-IN-ONE 300-PT SUMMARY */}
      {tab === 0 && (
        <Stack spacing={2.5}>
          {/* 300-Point Progress Breakdown */}
          <Paper sx={{ p: 2.5, borderRadius: 2.5 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2} flexWrap="wrap" gap={1}>
              <Box>
                <Typography fontWeight={900} fontSize={16}>
                  Merged 300-Point Conviction Scorecard ({Math.round(computedTotal300)} / 300)
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Equal 100-point scale per pillar: Technical (100) + Fundamental (100) + Event & News (100)
                </Typography>
              </Box>
              <Chip label={`${Math.round((computedTotal300 / 300) * 100)}% Overall Strength`} color="secondary" sx={{ fontWeight: 900 }} />
            </Stack>
            <Grid container spacing={2}>
              {[
                { label: 'Technical Score', val: t.technical_score ?? 0, color: 'success' as const },
                { label: 'Fundamental Score', val: f.fundamental_score ?? 0, color: 'info' as const },
                { label: 'Event & News Score', val: ev.event_score ?? 0, color: 'warning' as const },
              ].map((bar) => (
                <Grid item xs={12} md={4} key={bar.label}>
                  <Stack direction="row" justifyContent="space-between" mb={0.5}>
                    <Typography variant="body2" fontWeight={700}>{bar.label}</Typography>
                    <Typography variant="body2" fontWeight={900}>{bar.val} / 100</Typography>
                  </Stack>
                  <LinearProgress variant="determinate" value={bar.val} color={bar.color} sx={{ height: 10, borderRadius: 5 }} />
                </Grid>
              ))}
            </Grid>
          </Paper>

          {/* 3 Pillars Side-by-Side Overview Cards */}
          <Grid container spacing={2}>
            <Grid item xs={12} md={4}>
              <Paper sx={{ p: 2, height: '100%', borderRadius: 2.5 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1.5}>
                  <Typography fontWeight={900}>Technical Summary</Typography>
                  <Chip label={t.signal || '—'} size="small" color={t.signal?.includes('BUY') ? 'success' : t.signal === 'SELL' ? 'error' : 'default'} sx={{ fontWeight: 800 }} />
                </Stack>
                <Grid container spacing={1} mb={1.5}>
                  <Grid item xs={6}><MetricTile label="RSI (14)" value={fmt(t.rsi, 1)} /></Grid>
                  <Grid item xs={6}><MetricTile label="Volume Ratio" value={fmt(t.volume_ratio, 2, '', 'x')} /></Grid>
                  <Grid item xs={6}><MetricTile label="Target Price" value={fmt(t.target_price, 2, '₹')} color="success.main" /></Grid>
                  <Grid item xs={6}><MetricTile label="Stop Loss" value={fmt(t.stop_loss, 2, '₹')} color="error.main" /></Grid>
                  {meta.fo_eligible && (
                    <>
                      <Grid item xs={6}><MetricTile label="Future / Basis" value={`${fmt(t.future_price, 2, '₹')} (${fmt(t.basis_pct, 2, '', '%')})`} /></Grid>
                      <Grid item xs={6}><MetricTile label="OI Signal" value={t.oi_signal || '—'} /></Grid>
                    </>
                  )}
                </Grid>
                <Button size="small" onClick={() => setTab(1)}>Full Chart & Indicators →</Button>
              </Paper>
            </Grid>

            <Grid item xs={12} md={4}>
              <Paper sx={{ p: 2, height: '100%', borderRadius: 2.5 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1.5}>
                  <Typography fontWeight={900}>Fundamental Summary</Typography>
                  <Chip label={f.fundamental_grade || 'N/A'} size="small" color="info" sx={{ fontWeight: 800 }} />
                </Stack>
                <Grid container spacing={1} mb={1.5}>
                  <Grid item xs={6}><MetricTile label="Market Cap" value={fmt(f.market_cap_cr, 0, '₹', ' Cr')} /></Grid>
                  <Grid item xs={6}><MetricTile label="P/E Ratio" value={fmt(f.pe_ratio, 2, '', 'x')} /></Grid>
                  <Grid item xs={6}><MetricTile label="ROE %" value={fmt(f.roe_pct, 1, '', '%')} /></Grid>
                  <Grid item xs={6}><MetricTile label="Debt / Equity" value={fmt(f.debt_to_equity, 2)} /></Grid>
                  <Grid item xs={6}><MetricTile label="Sales Growth" value={fmt(f.sales_growth_pct, 1, '', '%')} /></Grid>
                  <Grid item xs={6}><MetricTile label="Profit Growth" value={fmt(f.profit_growth_pct, 1, '', '%')} /></Grid>
                </Grid>
                <Button size="small" onClick={() => setTab(2)}>All Financial Ratios →</Button>
              </Paper>
            </Grid>

            <Grid item xs={12} md={4}>
              <Paper sx={{ p: 2, height: '100%', borderRadius: 2.5 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1.5}>
                  <Typography fontWeight={900}>Event & News Summary</Typography>
                  <Chip
                    label={ev.event_sentiment}
                    size="small"
                    color={ev.event_sentiment === 'POSITIVE' ? 'success' : ev.event_sentiment === 'NEGATIVE' ? 'error' : 'default'}
                    sx={{ fontWeight: 800 }}
                  />
                </Stack>
                <Typography variant="caption" fontWeight={800} color="primary.main">
                  {ev.event_category} • {ev.latest_event_date}
                </Typography>
                <Typography fontWeight={700} fontSize={13.5} mt={0.5} mb={1.5}>
                  {ev.latest_event_headline}
                </Typography>
                <Stack spacing={1} mb={1.5}>
                  {(ev.events_list || []).slice(0, 2).map((art, i) => (
                    <Paper key={i} variant="outlined" sx={{ p: 1, borderRadius: 1.5 }}>
                      <Typography variant="caption" fontWeight={700} display="block">
                        {art.headline}
                      </Typography>
                      <Typography variant="caption" color="text.disabled">
                        {art.publisher}
                      </Typography>
                    </Paper>
                  ))}
                </Stack>
                <Button size="small" onClick={() => setTab(3)}>All News & Catalysts ({ev.news_count}) →</Button>
              </Paper>
            </Grid>
          </Grid>
        </Stack>
      )}

      {/* TAB 1: TECHNICAL */}
      {tab === 1 && (
        <Stack spacing={2.5}>
          {candles.length > 0 && (
            <Paper sx={{ p: 2, borderRadius: 2.5 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1.5}>
                <Typography fontWeight={800}>90-Session Price Action ({meta.symbol}.NS)</Typography>
                <Chip
                  label={t.signal || 'NO DATA'}
                  color={t.signal?.includes('BUY') ? 'success' : t.signal === 'SELL' ? 'error' : 'default'}
                  size="small"
                  sx={{ fontWeight: 900 }}
                />
              </Stack>
              <Box sx={{ width: '100%', height: 280 }}>
                <ResponsiveContainer>
                  <AreaChart data={candles}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} minTickGap={25} />
                    <YAxis domain={['auto', 'auto']} tick={{ fontSize: 11 }} />
                    <RechartsTooltip />
                    <Area type="monotone" dataKey="close" stroke="#00b0ff" fill="#00b0ff" fillOpacity={0.18} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </Box>
            </Paper>
          )}

          <Paper sx={{ p: 2, borderRadius: 2.5 }}>
            <Typography fontWeight={800} mb={1.5}>
              Technical Indicators, Targets & Risk Levels
            </Typography>
            <Grid container spacing={1.5}>
              <Grid item xs={6} sm={3} md={2}><MetricTile label="Signal" value={t.signal || '—'} color="primary.main" /></Grid>
              <Grid item xs={6} sm={3} md={2}><MetricTile label="RSI (14)" value={fmt(t.rsi, 1)} /></Grid>
              <Grid item xs={6} sm={3} md={2}><MetricTile label="ADX (14)" value={fmt(t.adx, 1)} /></Grid>
              <Grid item xs={6} sm={3} md={2}><MetricTile label="MACD" value={fmt(t.macd, 2)} /></Grid>
              <Grid item xs={6} sm={3} md={2}><MetricTile label="MACD Hist" value={fmt(t.macd_hist, 2)} /></Grid>
              <Grid item xs={6} sm={3} md={2}><MetricTile label="Supertrend" value={t.supertrend || '—'} /></Grid>

              <Grid item xs={6} sm={3} md={2}><MetricTile label="EMA 20" value={fmt(t.ema20, 2, '₹')} /></Grid>
              <Grid item xs={6} sm={3} md={2}><MetricTile label="EMA 50" value={fmt(t.ema50, 2, '₹')} /></Grid>
              <Grid item xs={6} sm={3} md={2}><MetricTile label="EMA 200" value={fmt(t.ema200, 2, '₹')} /></Grid>
              <Grid item xs={6} sm={3} md={2}><MetricTile label="VWAP (20D)" value={fmt(t.vwap, 2, '₹')} /></Grid>
              <Grid item xs={6} sm={3} md={2}><MetricTile label="Volume Ratio" value={fmt(t.volume_ratio, 2, '', 'x')} /></Grid>
              <Grid item xs={6} sm={3} md={2}><MetricTile label="ATR (14)" value={fmt(t.atr, 2)} /></Grid>

              <Grid item xs={6} sm={3} md={2}><MetricTile label="Support (S1)" value={fmt(t.support_1, 2, '₹')} /></Grid>
              <Grid item xs={6} sm={3} md={2}><MetricTile label="Resistance (R1)" value={fmt(t.resistance_1, 2, '₹')} /></Grid>
              <Grid item xs={6} sm={3} md={2}><MetricTile label="Target Price" value={fmt(t.target_price, 2, '₹')} color="success.main" /></Grid>
              <Grid item xs={6} sm={3} md={2}><MetricTile label="Stop Loss" value={fmt(t.stop_loss, 2, '₹')} color="error.main" /></Grid>
              <Grid item xs={6} sm={3} md={2}><MetricTile label="52W High" value={fmt(t.high_52w, 2, '₹')} /></Grid>
              <Grid item xs={6} sm={3} md={2}><MetricTile label="52W Low" value={fmt(t.low_52w, 2, '₹')} /></Grid>
            </Grid>

            {meta.fo_eligible && (
              <>
                <Divider sx={{ my: 2 }} />
                <Typography fontWeight={800} mb={1.25}>
                  Futures & Options Specifications
                </Typography>
                <Grid container spacing={1.5}>
                  <Grid item xs={6} sm={3} md={2}><MetricTile label="Future Price" value={fmt(t.future_price, 2, '₹')} /></Grid>
                  <Grid item xs={6} sm={3} md={2}><MetricTile label="Basis %" value={fmt(t.basis_pct, 2, '', '%')} /></Grid>
                  <Grid item xs={6} sm={3} md={2}><MetricTile label="Lot Size" value={fmt(meta.lot_size, 0)} /></Grid>
                  <Grid item xs={6} sm={3} md={2}><MetricTile label="Contract Value" value={fmt(t.lot_value, 0, '₹')} /></Grid>
                  <Grid item xs={6} sm={3} md={2}><MetricTile label="Margin (20%)" value={fmt(t.est_margin, 0, '₹')} /></Grid>
                  <Grid item xs={6} sm={3} md={2}><MetricTile label="OI Signal" value={t.oi_signal || '—'} /></Grid>
                </Grid>
              </>
            )}

            <Divider sx={{ my: 2 }} />
            <Typography fontWeight={800} mb={1}>
              Technical Score Breakdown ({t.technical_score ?? '—'}/100)
            </Typography>
            <Stack spacing={0.75}>
              {(t.technical_reasons || []).map((r, i) => (
                <Stack key={i} direction="row" spacing={1} alignItems="center">
                  <CheckCircle color="success" sx={{ fontSize: 16 }} />
                  <Typography variant="body2">{r}</Typography>
                </Stack>
              ))}
            </Stack>
          </Paper>
        </Stack>
      )}

      {/* TAB 2: FUNDAMENTAL */}
      {tab === 2 && (
        <Paper sx={{ p: 2.5, borderRadius: 2.5 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2}>
            <Box>
              <Typography fontWeight={800} fontSize={16}>
                Fundamental & Financial Health ({f.fundamental_grade || 'N/A'})
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Real metrics sourced via Yahoo Finance financial statements ({f.fundamental_source})
              </Typography>
            </Box>
            <Chip
              label={`Score: ${f.fundamental_score ?? '—'} / 100`}
              color="info"
              sx={{ fontWeight: 900 }}
            />
          </Stack>

          <Grid container spacing={1.5} mb={2.5}>
            <Grid item xs={6} sm={3} md={2}><MetricTile label="Market Cap" value={fmt(f.market_cap_cr, 0, '₹', ' Cr')} /></Grid>
            <Grid item xs={6} sm={3} md={2}><MetricTile label="P/E Ratio" value={fmt(f.pe_ratio, 2, '', 'x')} /></Grid>
            <Grid item xs={6} sm={3} md={2}><MetricTile label="P/B Ratio" value={fmt(f.pb_ratio, 2, '', 'x')} /></Grid>
            <Grid item xs={6} sm={3} md={2}><MetricTile label="ROE %" value={fmt(f.roe_pct, 1, '', '%')} /></Grid>
            <Grid item xs={6} sm={3} md={2}><MetricTile label="ROA %" value={fmt(f.roa_pct, 1, '', '%')} /></Grid>
            <Grid item xs={6} sm={3} md={2}><MetricTile label="Op Margin %" value={fmt(f.op_margin_pct, 1, '', '%')} /></Grid>

            <Grid item xs={6} sm={3} md={2}><MetricTile label="Debt / Equity" value={fmt(f.debt_to_equity, 2)} /></Grid>
            <Grid item xs={6} sm={3} md={2}><MetricTile label="Sales Growth" value={fmt(f.sales_growth_pct, 1, '', '%')} /></Grid>
            <Grid item xs={6} sm={3} md={2}><MetricTile label="Profit Growth" value={fmt(f.profit_growth_pct, 1, '', '%')} /></Grid>
            <Grid item xs={6} sm={3} md={2}><MetricTile label="EPS (TTM)" value={fmt(f.eps, 2, '₹')} /></Grid>
            <Grid item xs={6} sm={3} md={2}><MetricTile label="Book Value" value={fmt(f.book_value, 2, '₹')} /></Grid>
            <Grid item xs={6} sm={3} md={2}><MetricTile label="Dividend Yield" value={fmt(f.dividend_yield_pct, 2, '', '%')} /></Grid>

            <Grid item xs={6} sm={3}><MetricTile label="Promoter / Insider Holding" value={fmt(f.promoter_holding_pct, 1, '', '%')} /></Grid>
            <Grid item xs={6} sm={3}><MetricTile label="Institutional Holding" value={fmt(f.inst_holding_pct, 1, '', '%')} /></Grid>
          </Grid>

          <Divider sx={{ my: 2 }} />
          <Typography fontWeight={800} mb={1}>
            Key Fundamental Takeaways
          </Typography>
          <Stack spacing={0.75}>
            {(f.fundamental_reasons || []).map((r, i) => (
              <Stack key={i} direction="row" spacing={1} alignItems="center">
                <CheckCircle color="info" sx={{ fontSize: 16 }} />
                <Typography variant="body2">{r}</Typography>
              </Stack>
            ))}
          </Stack>
        </Paper>
      )}

      {/* TAB 3: EVENTS & NEWS */}
      {tab === 3 && (
        <Paper sx={{ p: 2.5, borderRadius: 2.5 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2} flexWrap="wrap" gap={1}>
            <Box>
              <Typography fontWeight={800} fontSize={16}>
                Latest Events, Results & Financial News ({meta.symbol})
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Primary Catalyst: {ev.event_category} — {ev.latest_event_headline}
              </Typography>
            </Box>
            <Stack direction="row" spacing={1}>
              <Chip
                label={ev.event_sentiment}
                color={ev.event_sentiment === 'POSITIVE' ? 'success' : ev.event_sentiment === 'NEGATIVE' ? 'error' : 'default'}
                sx={{ fontWeight: 900 }}
              />
              <Chip label={`Event Score: ${ev.event_score ?? '—'}/100`} color="warning" sx={{ fontWeight: 900 }} />
            </Stack>
          </Stack>

          <Stack spacing={1.5}>
            {(!ev.events_list || ev.events_list.length === 0) ? (
              <Alert severity="info">No recent breaking corporate announcements or news found for {meta.symbol}.</Alert>
            ) : (
              ev.events_list.map((art, i) => (
                <Card key={i} variant="outlined" sx={{ borderRadius: 2 }}>
                  <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" mb={0.5} flexWrap="wrap" gap={0.5}>
                      <Stack direction="row" spacing={0.75}>
                        <Chip
                          label={art.sentiment}
                          size="small"
                          color={art.sentiment === 'POSITIVE' ? 'success' : art.sentiment === 'NEGATIVE' ? 'error' : 'default'}
                          sx={{ height: 18, fontSize: 10, fontWeight: 800 }}
                        />
                        <Chip label={art.category} size="small" variant="outlined" sx={{ height: 18, fontSize: 10 }} />
                      </Stack>
                      <Typography variant="caption" color="text.secondary">
                        {art.published_at || 'Recent'}
                      </Typography>
                    </Stack>

                    <Typography fontWeight={800} fontSize={14}>
                      {art.headline}
                    </Typography>
                    {art.details && (
                      <Typography variant="body2" color="text.secondary" mt={0.5}>
                        {art.details}
                      </Typography>
                    )}

                    <Stack direction="row" justifyContent="space-between" alignItems="center" mt={1}>
                      <Typography variant="caption" color="text.disabled">
                        {art.publisher} ({art.source})
                      </Typography>
                      {art.url && (
                        <Button size="small" href={art.url} target="_blank" rel="noreferrer" endIcon={<OpenInNew sx={{ fontSize: 13 }} />}>
                          Read Source
                        </Button>
                      )}
                    </Stack>
                  </CardContent>
                </Card>
              ))
            )}
          </Stack>
        </Paper>
      )}
    </Box>
  );
}
