import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  FormControl,
  Grid,
  InputAdornment,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { OpenInNew, Refresh, Search, ArrowForward } from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import { fetchEventsFeed } from '../services/api';
import { ScreenerWorkspace } from '../components/ScreenerWorkspace';
import { UniverseSwitch } from '../components/UniverseSwitch';
import { setUniverse } from '../store';
import { useAppDispatch, useAppSelector } from '../store/hooks';

export default function EventsNewsPage() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const universe = useAppSelector((s) => s.ui.universe);

  const [tab, setTab] = useState(0);
  const [category, setCategory] = useState('ALL');
  const [sentiment, setSentiment] = useState('ALL');
  const [search, setSearch] = useState('');

  const { data: eventsData, isFetching, refetch } = useQuery({
    queryKey: ['events-feed', universe, category, sentiment, search],
    queryFn: () => fetchEventsFeed({ universe, category, sentiment, search }),
    staleTime: 60_000,
  });

  const events = eventsData?.events || [];

  return (
    <Box>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab label="Event & News Ranked Stocks" sx={{ fontWeight: 800 }} />
        <Tab label={`Live News & Catalyst Feed (${events.length})`} sx={{ fontWeight: 800 }} />
      </Tabs>

      {tab === 0 ? (
        <ScreenerWorkspace
          title="Event & News Share Screener"
          subtitle="Stocks ranked by Corporate Catalysts, Work Orders, Earnings Results & Live Financial News Sentiment"
          pillar="events"
        />
      ) : (
        <Box>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', md: 'center' }}
            spacing={1.5}
            mb={2}
          >
            <Box>
              <Typography variant="h5" fontWeight={900}>
                Live Corporate Events & Stock News Feed
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Real-time RSS headlines & tracked catalysts filtered by Futures Share (F&O) or All Share (NSE)
              </Typography>
            </Box>
            <Stack direction="row" spacing={1} alignItems="center">
              <UniverseSwitch value={universe} onChange={(u) => dispatch(setUniverse(u))} compact />
              <Button variant="outlined" size="small" startIcon={<Refresh />} onClick={() => refetch()}>
                Refresh
              </Button>
            </Stack>
          </Stack>

          <Paper sx={{ p: 1.5, mb: 2, borderRadius: 2.5 }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
              <TextField
                size="small"
                placeholder="Search stock symbol or event headline…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                sx={{ flex: 1 }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search fontSize="small" />
                    </InputAdornment>
                  ),
                }}
              />
              <FormControl size="small" sx={{ minWidth: 180 }}>
                <InputLabel>Category</InputLabel>
                <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
                  <MenuItem value="ALL">All Categories</MenuItem>
                  <MenuItem value="Work Order">Work Orders & Contracts</MenuItem>
                  <MenuItem value="Earnings">Earnings / Results</MenuItem>
                  <MenuItem value="Corporate Action">Dividends / Splits / Board</MenuItem>
                  <MenuItem value="Institutional">FII / DII / Promoter</MenuItem>
                  <MenuItem value="Regulatory">Regulatory & Policy</MenuItem>
                  <MenuItem value="Market News">General Market News</MenuItem>
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 140 }}>
                <InputLabel>Sentiment</InputLabel>
                <Select label="Sentiment" value={sentiment} onChange={(e) => setSentiment(e.target.value)}>
                  <MenuItem value="ALL">All Sentiments</MenuItem>
                  <MenuItem value="POSITIVE">Positive</MenuItem>
                  <MenuItem value="NEUTRAL">Neutral</MenuItem>
                  <MenuItem value="NEGATIVE">Negative</MenuItem>
                </Select>
              </FormControl>
            </Stack>
          </Paper>

          {isFetching && <LinearProgress sx={{ mb: 2 }} />}

          <Grid container spacing={2}>
            {events.map((ev, idx) => (
              <Grid item xs={12} md={6} key={`${ev.symbol || 'MKT'}-${idx}`}>
                <Card
                  variant="outlined"
                  sx={{
                    height: '100%',
                    borderRadius: 2.5,
                    cursor: ev.symbol ? 'pointer' : 'default',
                    '&:hover': ev.symbol ? { borderColor: 'primary.main' } : {},
                  }}
                  onClick={() => {
                    if (ev.symbol) navigate(`/stock/${ev.symbol}`);
                  }}
                >
                  <CardContent>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1} flexWrap="wrap" gap={0.5}>
                      <Stack direction="row" spacing={0.75} alignItems="center">
                        {ev.symbol && (
                          <Chip label={ev.symbol} color="primary" size="small" sx={{ fontWeight: 900 }} />
                        )}
                        <Chip
                          label={ev.sentiment}
                          size="small"
                          color={ev.sentiment === 'POSITIVE' ? 'success' : ev.sentiment === 'NEGATIVE' ? 'error' : 'default'}
                          sx={{ fontWeight: 800, fontSize: 10.5 }}
                        />
                        <Chip label={ev.category} size="small" variant="outlined" sx={{ fontSize: 10.5 }} />
                      </Stack>
                      <Typography variant="caption" color="text.secondary">
                        {ev.published_at || 'Recent'}
                      </Typography>
                    </Stack>

                    <Typography fontWeight={800} fontSize={14.5} gutterBottom>
                      {ev.headline}
                    </Typography>

                    {ev.details && (
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                        {ev.details}
                      </Typography>
                    )}

                    <Stack direction="row" justifyContent="space-between" alignItems="center" mt={1}>
                      <Typography variant="caption" color="text.disabled">
                        Source: {ev.publisher} ({ev.source})
                      </Typography>
                      <Stack direction="row" spacing={1}>
                        {ev.url && (
                          <Button
                            size="small"
                            href={ev.url}
                            target="_blank"
                            rel="noreferrer"
                            endIcon={<OpenInNew sx={{ fontSize: 14 }} />}
                            onClick={(e) => e.stopPropagation()}
                          >
                            Read
                          </Button>
                        )}
                        {ev.symbol && (
                          <Button size="small" endIcon={<ArrowForward sx={{ fontSize: 14 }} />}>
                            Stock 360°
                          </Button>
                        )}
                      </Stack>
                    </Stack>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        </Box>
      )}
    </Box>
  );
}
