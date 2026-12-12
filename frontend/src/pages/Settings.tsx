import React, { useState } from 'react';
import { Alert, Box, Button, Chip, Grid, Paper, Stack, TextField, Typography } from '@mui/material';
import { Refresh, Save } from '@mui/icons-material';
import { useQuery } from '@tanstack/react-query';
import { fetchHealth, getApiBaseUrl, refreshBackendCache } from '../services/api';

export default function Settings() {
  const [apiUrl, setApiUrl] = useState(() => localStorage.getItem('CUSTOM_API_URL') || '');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const { data: health, isFetching, refetch } = useQuery({
    queryKey: ['system-health'],
    queryFn: fetchHealth,
  });

  const handleSave = () => {
    if (apiUrl.trim()) localStorage.setItem('CUSTOM_API_URL', apiUrl.trim());
    else localStorage.removeItem('CUSTOM_API_URL');
    setSavedMsg('API endpoint preference saved. Active URL: ' + getApiBaseUrl());
    refetch();
  };

  return (
    <Box maxWidth={900}>
      <Typography variant="h5" fontWeight={900} gutterBottom>
        Settings, Railway Backend & API Health
      </Typography>
      <Typography variant="body2" color="text.secondary" mb={2.5}>
        Configure Railway FastAPI connection and inspect NSE dual-universe status
      </Typography>

      {savedMsg && <Alert severity="success" sx={{ mb: 2 }}>{savedMsg}</Alert>}

      <Grid container spacing={2}>
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2.5, borderRadius: 2.5 }}>
            <Typography fontWeight={800} mb={1.5}>
              Backend Connection (Railway / Local)
            </Typography>
            <TextField
              fullWidth
              size="small"
              label="Custom Railway API URL (leave blank for default proxy)"
              placeholder="https://brave-success-production-6aea.up.railway.app/api"
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
              sx={{ mb: 1.5 }}
            />
            <Typography variant="caption" color="text.secondary" display="block" mb={1.5}>
              Current Effective API Base: <b>{getApiBaseUrl()}</b>
            </Typography>
            <Stack direction="row" spacing={1}>
              <Button variant="contained" startIcon={<Save />} onClick={handleSave}>
                Save URL
              </Button>
              <Button variant="outlined" startIcon={<Refresh />} onClick={() => refreshBackendCache().then(() => refetch())}>
                Clear Backend Cache
              </Button>
            </Stack>
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2.5, borderRadius: 2.5 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1.5}>
              <Typography fontWeight={800}>Live System Health</Typography>
              <Chip
                label={health?.status === 'ok' ? 'ONLINE' : isFetching ? 'CHECKING' : 'OFFLINE'}
                color={health?.status === 'ok' ? 'success' : 'error'}
                size="small"
                sx={{ fontWeight: 900 }}
              />
            </Stack>
            <Stack spacing={1}>
              <Typography variant="body2">Version: <b>{health?.version || '—'}</b></Typography>
              <Typography variant="body2">
                Option 1 (Futures / F&O): <b>{health?.universes?.futures ?? '—'}</b> stocks
              </Typography>
              <Typography variant="body2">
                Option 2 (All NSE Shares): <b>{health?.universes?.all ?? '—'}</b> stocks
              </Typography>
              <Typography variant="body2">
                Angel One SmartAPI: <b>{health?.angel_one_configured ? 'Configured via Env' : 'Fallback (Yahoo Finance Active)'}</b>
              </Typography>
              <Typography variant="body2">
                Market Session: <b>{health?.session?.message || '—'}</b>
              </Typography>
            </Stack>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}
