import React, { useMemo, useState } from 'react';
import { Box, Button, Paper, Stack, TextField, Typography } from '@mui/material';
import { Add } from '@mui/icons-material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addToWatchlist, fetchWatchlist, removeFromWatchlist } from '../services/api';
import { PriorityStockTable } from '../components/PriorityStockTable';
import { setSortStack } from '../store';
import { useAppDispatch, useAppSelector } from '../store/hooks';

export default function Watchlist() {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const preset = useAppSelector((s) => s.ui.preset);
  const sortStack = useAppSelector((s) => s.ui.sortStack);
  const [symbolInput, setSymbolInput] = useState('');
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(25);

  const { data, isLoading } = useQuery({
    queryKey: ['watchlist-page', preset],
    queryFn: () => fetchWatchlist(preset),
  });

  const addMut = useMutation({
    mutationFn: (sym: string) => addToWatchlist(sym),
    onSuccess: () => {
      setSymbolInput('');
      queryClient.invalidateQueries({ queryKey: ['watchlist-page'] });
      queryClient.invalidateQueries({ queryKey: ['watchlist-symbols'] });
    },
  });

  const removeMut = useMutation({
    mutationFn: (sym: string) => removeFromWatchlist(sym),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['watchlist-page'] });
      queryClient.invalidateQueries({ queryKey: ['watchlist-symbols'] });
    },
  });

  const symsSet = useMemo(() => new Set(data?.symbols || []), [data]);
  const stocks = data?.stocks || [];

  return (
    <Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} spacing={1.5} mb={2}>
        <Box>
          <Typography variant="h5" fontWeight={900}>
            Watchlist (3-Pillar Tracked Stocks)
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Track your shortlisted F&O and NSE shares with live Technical, Fundamental, Event & Priority scores
          </Typography>
        </Box>

        <Paper sx={{ p: 1, display: 'flex', gap: 1 }}>
          <TextField
            size="small"
            placeholder="Add symbol (e.g. BEL)"
            value={symbolInput}
            onChange={(e) => setSymbolInput(e.target.value.toUpperCase())}
          />
          <Button
            variant="contained"
            startIcon={<Add />}
            disabled={!symbolInput.trim() || addMut.isPending}
            onClick={() => addMut.mutate(symbolInput.trim())}
          >
            Add
          </Button>
        </Paper>
      </Stack>

      <PriorityStockTable
        stocks={stocks.slice((page - 1) * rowsPerPage, page * rowsPerPage)}
        loading={isLoading}
        universe="futures"
        pillar="all"
        sortStack={sortStack}
        onSortStackChange={(s) => dispatch(setSortStack(s))}
        total={stocks.length}
        page={page}
        rowsPerPage={rowsPerPage}
        onPageChange={setPage}
        onRowsPerPageChange={setRowsPerPage}
        watchlistSymbols={symsSet}
        onToggleWatchlist={(sym) => removeMut.mutate(sym)}
      />
    </Box>
  );
}
