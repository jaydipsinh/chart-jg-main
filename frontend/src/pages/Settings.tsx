import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Grid,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { Refresh, Save, VerifiedUser } from '@mui/icons-material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchHealth,
  getApiBaseUrl,
  getPreferredProvider,
  refreshBackendCache,
  setPreferredProvider,
  testAngelOneConnection,
  type DataProvider,
} from '../services/api';

export default function Settings() {
  const queryClient = useQueryClient();
  const [apiUrl, setApiUrl] = useState(() => localStorage.getItem('CUSTOM_API_URL') || '');
  const [provider, setProvider] = useState<DataProvider>(() => getPreferredProvider());

  const [angelApiKey, setAngelApiKey] = useState(() => localStorage.getItem('ANGEL_API_KEY') || '');
  const [angelClientId, setAngelClientId] = useState(() => localStorage.getItem('ANGEL_CLIENT_ID') || '');
  const [angelPassword, setAngelPassword] = useState(() => localStorage.getItem('ANGEL_PASSWORD') || '');
  const [angelTotpSecret, setAngelTotpSecret] = useState(() => localStorage.getItem('ANGEL_TOTP_SECRET') || '');

  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [testing, setTesting] = useState(false);

  const { data: health, isFetching, refetch } = useQuery({
    queryKey: ['system-health'],
    queryFn: fetchHealth,
  });

  const handleSaveBackend = () => {
    if (apiUrl.trim()) localStorage.setItem('CUSTOM_API_URL', apiUrl.trim());
    else localStorage.removeItem('CUSTOM_API_URL');
    setSavedMsg('API endpoint preference saved. Active URL: ' + getApiBaseUrl());
    refetch();
  };

  const handleProviderChange = (_: React.MouseEvent<HTMLElement>, next: DataProvider | null) => {
    if (!next) return;
    setProvider(next);
    setPreferredProvider(next);
    queryClient.invalidateQueries();
  };

  const handleSaveAngel = () => {
    if (angelApiKey.trim()) localStorage.setItem('ANGEL_API_KEY', angelApiKey.trim());
    else localStorage.removeItem('ANGEL_API_KEY');
    if (angelClientId.trim()) localStorage.setItem('ANGEL_CLIENT_ID', angelClientId.trim());
    else localStorage.removeItem('ANGEL_CLIENT_ID');
    if (angelPassword.trim()) localStorage.setItem('ANGEL_PASSWORD', angelPassword.trim());
    else localStorage.removeItem('ANGEL_PASSWORD');
    if (angelTotpSecret.trim()) localStorage.setItem('ANGEL_TOTP_SECRET', angelTotpSecret.trim());
    else localStorage.removeItem('ANGEL_TOTP_SECRET');
    setSavedMsg('Angel One SmartAPI session configuration saved in browser storage.');
    queryClient.invalidateQueries();
    refetch();
  };

  const handleTestAngel = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      handleSaveAngel();
      const res = await testAngelOneConnection();
      setTestResult(res);
    } catch (err) {
      setTestResult({ ok: false, message: (err as Error).message || 'Connection test failed.' });
    } finally {
      setTesting(false);
    }
  };

  return (
    <Box maxWidth={960}>
      <Typography variant="h5" fontWeight={900} gutterBottom>
        Settings, Live Data APIs & System Health
      </Typography>
      <Typography variant="body2" color="text.secondary" mb={2.5}>
        Configure your Live Price Data Feed (Angel One SmartAPI + Yahoo Finance), Backend URL, and inspect NSE dual-universe status
      </Typography>

      {savedMsg && <Alert severity="success" sx={{ mb: 2 }}>{savedMsg}</Alert>}
      {testResult && (
        <Alert severity={testResult.ok ? 'success' : 'warning'} sx={{ mb: 2 }}>
          {testResult.message}
        </Alert>
      )}

      <Grid container spacing={2}>
        {/* Live Data Provider + Angel One Config */}
        <Grid item xs={12}>
          <Paper sx={{ p: 2.5, borderRadius: 2.5 }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} spacing={1.5} mb={2}>
              <Box>
                <Typography fontWeight={800} fontSize={16}>
                  Live Market Data API Configuration
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Select primary price feed. If Angel One is not configured or unmapped, Yahoo Finance Live is used automatically.
                </Typography>
              </Box>
              <ToggleButtonGroup
                exclusive
                size="small"
                value={provider}
                onChange={handleProviderChange}
              >
                <ToggleButton value="angel_one" sx={{ fontWeight: 800 }}>
                  Angel One SmartAPI (Primary)
                </ToggleButton>
                <ToggleButton value="yfinance" sx={{ fontWeight: 800 }}>
                  Yahoo Finance Live
                </ToggleButton>
              </ToggleButtonGroup>
            </Stack>

            <Grid container spacing={1.5} mb={2}>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  size="small"
                  label="Angel API Key"
                  value={angelApiKey}
                  onChange={(e) => setAngelApiKey(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  size="small"
                  label="Angel Client ID"
                  value={angelClientId}
                  onChange={(e) => setAngelClientId(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  size="small"
                  type="password"
                  label="Angel Password / PIN"
                  value={angelPassword}
                  onChange={(e) => setAngelPassword(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  size="small"
                  type="password"
                  label="Angel TOTP Secret"
                  value={angelTotpSecret}
                  onChange={(e) => setAngelTotpSecret(e.target.value)}
                />
              </Grid>
            </Grid>

            <Stack direction="row" spacing={1.25} flexWrap="wrap">
              <Button variant="contained" startIcon={<Save />} onClick={handleSaveAngel}>
                Save Angel One Config
              </Button>
              <Button variant="outlined" startIcon={<VerifiedUser />} onClick={handleTestAngel} disabled={testing}>
                {testing ? 'Testing Auth…' : 'Test Angel One Login'}
              </Button>
            </Stack>
          </Paper>
        </Grid>

        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2.5, borderRadius: 2.5 }}>
            <Typography fontWeight={800} mb={1.5}>
              Backend Connection (Vercel / Railway)
            </Typography>
            <TextField
              fullWidth
              size="small"
              label="Custom Railway API URL (leave blank for built-in Vercel /api)"
              placeholder="https://your-railway-app.up.railway.app/api"
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
              sx={{ mb: 1.5 }}
            />
            <Typography variant="caption" color="text.secondary" display="block" mb={1.5}>
              Current Effective API Base: <b>{getApiBaseUrl()}</b>
            </Typography>
            <Stack direction="row" spacing={1}>
              <Button variant="contained" startIcon={<Save />} onClick={handleSaveBackend}>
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
                Angel One SmartAPI: <b>{health?.angel_one_configured ? 'Active (Configured)' : 'Using Yahoo Finance Live Fallback'}</b>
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
