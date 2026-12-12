import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  FormControl,
  Grid,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { Clear, Refresh, Search } from '@mui/icons-material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addToWatchlist,
  fetchStocksList,
  fetchWatchlist,
  removeFromWatchlist,
} from '../services/api';
import { setPreset, setSortStack, setUniverse } from '../store';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import type { PillarType, UniverseType } from '../types/stock';
import { MultiSortBar } from './MultiSortBar';
import { PriorityStockTable } from './PriorityStockTable';
import { UniverseSwitch } from './UniverseSwitch';

interface ScreenerWorkspaceProps {
  title: string;
  subtitle: string;
  pillar: PillarType;
  fixedUniverse?: UniverseType;
}

export const ScreenerWorkspace: React.FC<ScreenerWorkspaceProps> = ({
  title,
  subtitle,
  pillar,
  fixedUniverse,
}) => {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();

  const storeUniverse = useAppSelector((s) => s.ui.universe);
  const preset = useAppSelector((s) => s.ui.preset);
  const sortStack = useAppSelector((s) => s.ui.sortStack);

  const activeUniverse: UniverseType = fixedUniverse || storeUniverse;

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [cap, setCap] = useState('ALL');
  const [sector, setSector] = useState('ALL');
  const [signal, setSignal] = useState('ALL');
  const [sentiment, setSentiment] = useState('ALL');
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(25);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: [
      'stocks-list',
      activeUniverse,
      pillar,
      preset,
      sortStack,
      cap,
      sector,
      signal,
      sentiment,
      debouncedSearch,
      page,
      rowsPerPage,
    ],
    queryFn: () =>
      fetchStocksList({
        universe: activeUniverse,
        pillar,
        preset,
        sort: sortStack,
        cap,
        sector,
        signal,
        sentiment,
        search: debouncedSearch,
        page,
        limit: rowsPerPage,
        enrich: true,
      }),
    placeholderData: (prev) => prev,
  });

  const { data: wlData } = useQuery({
    queryKey: ['watchlist-symbols'],
    queryFn: () => fetchWatchlist(preset),
    staleTime: 60_000,
  });

  const watchlistSet = useMemo(() => new Set(wlData?.symbols || []), [wlData]);

  const toggleWatchMutation = useMutation({
    mutationFn: async (symbol: string) => {
      if (watchlistSet.has(symbol)) {
        await removeFromWatchlist(symbol);
      } else {
        await addToWatchlist(symbol);
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['watchlist-symbols'] }),
  });

  const handleUniverseChange = (next: UniverseType) => {
    dispatch(setUniverse(next));
    setPage(1);
  };

  const resetAllFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setCap('ALL');
    setSector('ALL');
    setSignal('ALL');
    setSentiment('ALL');
    setPage(1);
  };

  const stocks = data?.stocks || [];
  const topLeader = stocks[0];

  return (
    <Box>
      {/* Header + 2-Option Universe Switch */}
      <Stack
        direction={{ xs: 'column', lg: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', lg: 'center' }}
        spacing={1.5}
        mb={2}
      >
        <Box>
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="h5" fontWeight={900}>
              {title}
            </Typography>
            <Chip
              label={activeUniverse === 'futures' ? 'Option 1: Futures (F&O)' : 'Option 2: All NSE'}
              color="primary"
              size="small"
              sx={{ fontWeight: 800 }}
            />
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {subtitle}
          </Typography>
        </Box>

        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ xs: 'stretch', sm: 'center' }}>
          {!fixedUniverse && (
            <UniverseSwitch
              value={activeUniverse}
              onChange={handleUniverseChange}
              counts={data?.universe_counts}
              compact
            />
          )}
          <Button
            variant="outlined"
            size="small"
            startIcon={<Refresh />}
            onClick={() => refetch()}
            disabled={isFetching}
          >
            Refresh
          </Button>
        </Stack>
      </Stack>

      {/* Summary KPI Strip */}
      <Grid container spacing={1.5} mb={2}>
        <Grid item xs={6} sm={3}>
          <Card variant="outlined">
            <CardContent sx={{ py: 1.25, '&:last-child': { pb: 1.25 } }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                MATCHING STOCKS
              </Typography>
              <Typography variant="h6" fontWeight={900}>
                {data?.total?.toLocaleString('en-IN') ?? '—'}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={3}>
          <Card variant="outlined">
            <CardContent sx={{ py: 1.25, '&:last-child': { pb: 1.25 } }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                #1 PRIORITY LEADER
              </Typography>
              <Typography variant="h6" fontWeight={900} color="primary.main" noWrap>
                {topLeader ? `${topLeader.symbol} (${topLeader.priority_score ?? '—'})` : '—'}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={3}>
          <Card variant="outlined">
            <CardContent sx={{ py: 1.25, '&:last-child': { pb: 1.25 } }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                ACTIVE UNIVERSE
              </Typography>
              <Typography variant="h6" fontWeight={900}>
                {activeUniverse === 'futures' ? 'F&O Stocks' : 'All NSE Shares'}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={6} sm={3}>
          <Card variant="outlined">
            <CardContent sx={{ py: 1.25, '&:last-child': { pb: 1.25 } }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700}>
                PRIORITY WEIGHTS
              </Typography>
              <Typography variant="body2" fontWeight={800} mt={0.4}>
                {preset.replace('_', ' ').toUpperCase()}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Multi-Sort & Priority Engine Bar */}
      <MultiSortBar
        preset={preset}
        onPresetChange={(p) => dispatch(setPreset(p))}
        sortStack={sortStack}
        onSortChange={(s) => {
          dispatch(setSortStack(s));
          setPage(1);
        }}
      />

      {/* Filter Bar */}
      <Paper sx={{ p: 1.5, mb: 2, borderRadius: 2.5 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.25} alignItems={{ xs: 'stretch', md: 'center' }}>
          <TextField
            size="small"
            placeholder={`Search ${activeUniverse === 'futures' ? 'F&O' : 'All NSE'} symbol, company or sector…`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ flex: 1, minWidth: 210 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search fontSize="small" />
                </InputAdornment>
              ),
            }}
          />

          <FormControl size="small" sx={{ minWidth: 130 }}>
            <InputLabel>Market Cap</InputLabel>
            <Select label="Market Cap" value={cap} onChange={(e) => { setCap(e.target.value); setPage(1); }}>
              <MenuItem value="ALL">All Caps</MenuItem>
              <MenuItem value="LARGE">Large Cap</MenuItem>
              <MenuItem value="MID">Mid Cap</MenuItem>
              <MenuItem value="SMALL">Small Cap</MenuItem>
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: 165 }}>
            <InputLabel>Sector</InputLabel>
            <Select label="Sector" value={sector} onChange={(e) => { setSector(e.target.value); setPage(1); }}>
              <MenuItem value="ALL">All Sectors</MenuItem>
              {(data?.sectors || []).map((s) => (
                <MenuItem key={s} value={s}>{s}</MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: 130 }}>
            <InputLabel>Tech Signal</InputLabel>
            <Select label="Tech Signal" value={signal} onChange={(e) => { setSignal(e.target.value); setPage(1); }}>
              <MenuItem value="ALL">All Signals</MenuItem>
              <MenuItem value="STRONG BUY">Strong Buy</MenuItem>
              <MenuItem value="BUY">Buy</MenuItem>
              <MenuItem value="HOLD">Hold</MenuItem>
              <MenuItem value="SELL">Sell</MenuItem>
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: 130 }}>
            <InputLabel>Event Sentiment</InputLabel>
            <Select label="Event Sentiment" value={sentiment} onChange={(e) => { setSentiment(e.target.value); setPage(1); }}>
              <MenuItem value="ALL">All News</MenuItem>
              <MenuItem value="POSITIVE">Positive</MenuItem>
              <MenuItem value="NEUTRAL">Neutral</MenuItem>
              <MenuItem value="NEGATIVE">Negative</MenuItem>
            </Select>
          </FormControl>

          <Button size="small" startIcon={<Clear />} onClick={resetAllFilters}>
            Reset
          </Button>
        </Stack>
      </Paper>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {(error as Error).message || 'Failed to load stock priority list.'}
        </Alert>
      )}

      {/* Priority Sticky-Header Stock Table */}
      <PriorityStockTable
        stocks={stocks}
        loading={isLoading || isFetching}
        universe={activeUniverse}
        pillar={pillar}
        sortStack={sortStack}
        onSortStackChange={(s) => {
          dispatch(setSortStack(s));
          setPage(1);
        }}
        total={data?.total || 0}
        page={data?.page || page}
        rowsPerPage={rowsPerPage}
        onPageChange={(nextPage) => setPage(nextPage)}
        onRowsPerPageChange={(nextLimit) => {
          setRowsPerPage(nextLimit);
          setPage(1);
        }}
        watchlistSymbols={watchlistSet}
        onToggleWatchlist={(sym) => toggleWatchMutation.mutate(sym)}
      />
    </Box>
  );
};
