import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Card,
  CardContent,
  Chip,
  Grid,
  LinearProgress,
  Paper,
  Stack,
  Tab,
  Tabs,
  Typography,
} from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { fetchEventsFeed, fetchStocksList } from '../services/api';
import { ScreenerWorkspace } from '../components/ScreenerWorkspace';
import { UniverseSwitch } from '../components/UniverseSwitch';
import { setUniverse } from '../store';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import type { PillarType } from '../types/stock';

export default function CoverAllListing() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const universe = useAppSelector((s) => s.ui.universe);
  const [sectionTab, setSectionTab] = useState<number>(0);

  const { data: topLeaders, isFetching: loadingLeaders } = useQuery({
    queryKey: ['cover-all-leaders', universe],
    queryFn: () =>
      fetchStocksList({
        universe,
        pillar: 'master_300',
        sort: [
          { field: 'total_points', dir: 'desc' },
          { field: 'technical_score', dir: 'desc' },
          { field: 'fundamental_score', dir: 'desc' },
        ],
        limit: 8,
        enrich: true,
      }),
    staleTime: 60_000,
  });

  const { data: liveEvents } = useQuery({
    queryKey: ['cover-all-events', universe],
    queryFn: () => fetchEventsFeed({ universe }),
    staleTime: 60_000,
  });

  const activePillar: PillarType =
    sectionTab === 0
      ? 'master_300'
      : sectionTab === 1
      ? 'technical'
      : sectionTab === 2
      ? 'fundamental'
      : 'events';

  return (
    <Box>
      {/* Header Banner */}
      <Paper sx={{ p: 2, mb: 2, borderRadius: 2.5 }}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', md: 'center' }}
          spacing={1.5}
        >
          <Box>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
              <Typography variant="h5" fontWeight={900}>
                Cover-All Unified Terminal
              </Typography>
              <Chip label="100 Tech + 100 Fund + 100 Event = 300 Pts" color="secondary" size="small" sx={{ fontWeight: 900 }} />
            </Stack>
            <Typography variant="body2" color="text.secondary">
              Complete single-place coverage: top 300-point leaders, live market news catalysts, Futures (F&O) & All NSE multi-sort views
            </Typography>
          </Box>
          <UniverseSwitch
            value={universe}
            onChange={(u) => dispatch(setUniverse(u))}
            counts={topLeaders?.universe_counts}
            compact
          />
        </Stack>
      </Paper>

      {/* Top 4 Merged 300-Point Leaderboard Cards */}
      {loadingLeaders && <LinearProgress sx={{ mb: 1.5 }} />}
      <Grid container spacing={1.5} mb={2.5}>
        {(topLeaders?.stocks || []).slice(0, 4).map((s, idx) => (
          <Grid item xs={12} sm={6} md={3} key={s.symbol}>
            <Card
              variant="outlined"
              onClick={() => navigate(`/stock/${s.symbol}`)}
              sx={{
                cursor: 'pointer',
                borderRadius: 2.5,
                '&:hover': { borderColor: 'primary.main' },
              }}
            >
              <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" mb={0.5}>
                  <Stack direction="row" spacing={0.75} alignItems="center">
                    <Chip label={`#${idx + 1}`} size="small" color="primary" sx={{ height: 18, fontSize: 10, fontWeight: 900 }} />
                    <Typography fontWeight={900} fontSize={15}>{s.symbol}</Typography>
                  </Stack>
                  <Chip
                    label={`${Math.round(s.total_points ?? 0)}/300`}
                    size="small"
                    color="secondary"
                    sx={{ fontWeight: 900 }}
                  />
                </Stack>
                <Typography variant="caption" color="text.secondary" noWrap display="block" mb={1}>
                  {s.name} • {s.current_price != null ? `₹${s.current_price.toLocaleString('en-IN')}` : '—'}
                </Typography>
                <Stack direction="row" spacing={0.75} flexWrap="wrap">
                  <Chip label={`T:${s.technical_score ?? '—'}`} size="small" variant="outlined" color="success" sx={{ height: 19, fontSize: 10.5, fontWeight: 800 }} />
                  <Chip label={`F:${s.fundamental_score ?? '—'}`} size="small" variant="outlined" color="info" sx={{ height: 19, fontSize: 10.5, fontWeight: 800 }} />
                  <Chip label={`E:${s.event_score ?? '—'}`} size="small" variant="outlined" color="warning" sx={{ height: 19, fontSize: 10.5, fontWeight: 800 }} />
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Switchable View Sections Covering Everything */}
      <Tabs value={sectionTab} onChange={(_, v) => setSectionTab(v)} variant="scrollable" scrollButtons="auto" sx={{ mb: 2 }}>
        <Tab label="All-in-One 300-Pt Matrix" sx={{ fontWeight: 800 }} />
        <Tab label="Technical Focus (/100)" sx={{ fontWeight: 800 }} />
        <Tab label="Fundamental Focus (/100)" sx={{ fontWeight: 800 }} />
        <Tab label="Event & News Stocks (/100)" sx={{ fontWeight: 800 }} />
        <Tab label={`Live News Feed (${liveEvents?.total ?? 0})`} sx={{ fontWeight: 800 }} />
      </Tabs>

      {sectionTab < 4 ? (
        <ScreenerWorkspace
          title={
            sectionTab === 0
              ? 'Complete 300-Point Table (Technical + Fundamental + Event)'
              : sectionTab === 1
              ? 'Cover-All: Technical Analysis View'
              : sectionTab === 2
              ? 'Cover-All: Fundamental Analysis View'
              : 'Cover-All: Event & News Ranked View'
          }
          subtitle="Click any stock row to open its full 300-point Stock 360° Detail page"
          pillar={activePillar}
        />
      ) : (
        <Grid container spacing={1.5}>
          {(liveEvents?.events || []).slice(0, 20).map((ev, i) => (
            <Grid item xs={12} md={6} key={i}>
              <Card
                variant="outlined"
                onClick={() => ev.symbol && navigate(`/stock/${ev.symbol}`)}
                sx={{ cursor: ev.symbol ? 'pointer' : 'default', borderRadius: 2 }}
              >
                <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                  <Stack direction="row" spacing={0.75} alignItems="center" mb={0.5} flexWrap="wrap">
                    {ev.symbol && <Chip label={ev.symbol} size="small" color="primary" sx={{ fontWeight: 900 }} />}
                    <Chip
                      label={ev.sentiment}
                      size="small"
                      color={ev.sentiment === 'POSITIVE' ? 'success' : ev.sentiment === 'NEGATIVE' ? 'error' : 'default'}
                      sx={{ fontWeight: 800, fontSize: 10 }}
                    />
                    <Chip label={ev.category} size="small" variant="outlined" sx={{ fontSize: 10 }} />
                    <Typography variant="caption" color="text.secondary" sx={{ ml: 'auto !important' }}>
                      {ev.published_at}
                    </Typography>
                  </Stack>
                  <Typography fontWeight={800} fontSize={14}>{ev.headline}</Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}
    </Box>
  );
}
