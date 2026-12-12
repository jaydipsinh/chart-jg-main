import React from 'react';
import { ToggleButtonGroup, ToggleButton, Chip, Stack, Typography, useTheme } from '@mui/material';
import { Analytics, GridView } from '@mui/icons-material';
import type { UniverseType } from '../types/stock';

interface UniverseSwitchProps {
  value: UniverseType;
  onChange: (next: UniverseType) => void;
  counts?: { futures: number; all: number };
  compact?: boolean;
}

export const UniverseSwitch: React.FC<UniverseSwitchProps> = ({
  value,
  onChange,
  counts,
  compact = false,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  return (
    <ToggleButtonGroup
      exclusive
      value={value}
      onChange={(_, v) => {
        if (v) onChange(v);
      }}
      size={compact ? 'small' : 'medium'}
      sx={{
        bgcolor: isDark ? 'rgba(15,23,42,0.8)' : '#f1f5f9',
        p: 0.4,
        borderRadius: 2.5,
        border: '1px solid',
        borderColor: 'divider',
        '& .MuiToggleButton-root': {
          border: 'none',
          borderRadius: '8px !important',
          textTransform: 'none',
          fontWeight: 700,
          px: compact ? 1.5 : 2,
          py: compact ? 0.5 : 0.75,
          color: 'text.secondary',
          '&.Mui-selected': {
            bgcolor: isDark ? 'rgba(0,176,255,0.18)' : 'primary.main',
            color: isDark ? '#38bdf8' : '#fff',
            boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
            '&:hover': {
              bgcolor: isDark ? 'rgba(0,176,255,0.25)' : 'primary.dark',
            },
          },
        },
      }}
    >
      <ToggleButton value="futures">
        <Stack direction="row" alignItems="center" spacing={0.75}>
          <Analytics sx={{ fontSize: 16 }} />
          <Typography variant="body2" fontWeight={700} fontSize={compact ? 12 : 13}>
            1. Futures Share (F&O)
          </Typography>
          {counts?.futures != null && (
            <Chip
              label={counts.futures}
              size="small"
              sx={{
                height: 18,
                fontSize: '0.65rem',
                fontWeight: 800,
                bgcolor: value === 'futures' ? 'rgba(255,255,255,0.22)' : 'action.selected',
                color: 'inherit',
              }}
            />
          )}
        </Stack>
      </ToggleButton>

      <ToggleButton value="all">
        <Stack direction="row" alignItems="center" spacing={0.75}>
          <GridView sx={{ fontSize: 16 }} />
          <Typography variant="body2" fontWeight={700} fontSize={compact ? 12 : 13}>
            2. All Share (NSE)
          </Typography>
          {counts?.all != null && (
            <Chip
              label={counts.all.toLocaleString('en-IN')}
              size="small"
              sx={{
                height: 18,
                fontSize: '0.65rem',
                fontWeight: 800,
                bgcolor: value === 'all' ? 'rgba(255,255,255,0.22)' : 'action.selected',
                color: 'inherit',
              }}
            />
          )}
        </Stack>
      </ToggleButton>
    </ToggleButtonGroup>
  );
};
