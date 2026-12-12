import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Typography,
  useTheme,
} from '@mui/material';
import { CheckCircle, LockOpen, Security } from '@mui/icons-material';

export const OneTimeAccessBanner: React.FC = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const [hasAccess, setHasAccess] = useState<boolean>(() => {
    try {
      return localStorage.getItem('FNO_TERMINAL_ACCESS') === 'granted';
    } catch {
      return false;
    }
  });
  const [traderName, setTraderName] = useState<string>(() => {
    try {
      return localStorage.getItem('FNO_TRADER_NAME') || '';
    } catch {
      return '';
    }
  });
  const [justUnlocked, setJustUnlocked] = useState(false);

  const handleAllowAccess = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem('FNO_TERMINAL_ACCESS', 'granted');
      if (traderName.trim()) {
        localStorage.setItem('FNO_TRADER_NAME', traderName.trim());
      }
    } catch {
      // ignore storage errors
    }
    setHasAccess(true);
    setJustUnlocked(true);
    setTimeout(() => setJustUnlocked(false), 4000);
  };

  if (justUnlocked) {
    return (
      <Alert severity="success" sx={{ mb: 2, fontWeight: 700 }}>
        Access Authorized{traderName.trim() ? ` for ${traderName.trim()}` : ''}! Terminal permanently unlocked.
      </Alert>
    );
  }

  if (hasAccess) return null;

  return (
    <Paper
      component="form"
      onSubmit={handleAllowAccess}
      elevation={2}
      sx={{
        p: { xs: 1.75, sm: 2.25 },
        mb: 2.5,
        borderRadius: 3,
        border: '2px solid',
        borderColor: 'success.main',
        background: isDark
          ? 'linear-gradient(135deg, rgba(0,230,118,0.12) 0%, rgba(0,176,255,0.08) 100%)'
          : 'linear-gradient(135deg, #f0fdf4 0%, #f0f9ff 100%)',
      }}
    >
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={2}
        alignItems={{ xs: 'stretch', md: 'center' }}
        justifyContent="space-between"
      >
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Box
            sx={{
              width: 42,
              height: 42,
              borderRadius: '50%',
              bgcolor: 'rgba(0,230,118,0.16)',
              border: '2px solid',
              borderColor: 'success.main',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <LockOpen sx={{ color: 'success.main', fontSize: 22 }} />
          </Box>
          <Box>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
              <Typography fontWeight={900} fontSize={15}>
                One-Time Terminal Access Authorization
              </Typography>
              <Chip label="One-Time Submit" size="small" color="success" sx={{ height: 19, fontSize: 10, fontWeight: 900 }} />
            </Stack>
            <Typography variant="caption" color="text.secondary" display="block">
              Click Submit once to permanently allow access across Futures (F&O), All NSE Shares, and Stock 360° views.
            </Typography>
          </Box>
        </Stack>

        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} alignItems="center">
          <TextField
            size="small"
            placeholder="Trader Name (Optional)"
            value={traderName}
            onChange={(e) => setTraderName(e.target.value)}
            sx={{ width: { xs: '100%', sm: 200 } }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Security fontSize="small" color="action" />
                </InputAdornment>
              ),
            }}
          />
          <Button
            type="submit"
            variant="contained"
            color="success"
            startIcon={<CheckCircle />}
            sx={{ fontWeight: 900, px: 3, whiteSpace: 'nowrap', width: { xs: '100%', sm: 'auto' } }}
          >
            Submit & Allow Access
          </Button>
        </Stack>
      </Stack>
    </Paper>
  );
};
