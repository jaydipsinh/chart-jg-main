import React from 'react';
import {
  Box,
  Chip,
  FormControl,
  IconButton,
  MenuItem,
  Paper,
  Select,
  Stack,
  Tooltip,
  Typography,
  Button,
} from '@mui/material';
import { Add, ArrowDownward, ArrowUpward, Close, Sort, AutoAwesome } from '@mui/icons-material';
import type { PriorityPreset, SortCriterion } from '../types/stock';

export const SORT_FIELD_OPTIONS: { value: string; label: string }[] = [
  { value: 'total_points', label: 'Total Points (/300)' },
  { value: 'priority_score', label: 'Master Priority (/100)' },
  { value: 'technical_score', label: 'Technical Score (/100)' },
  { value: 'fundamental_score', label: 'Fundamental Score (/100)' },
  { value: 'event_score', label: 'Event / News Score (/100)' },
  { value: 'change_pct', label: '% Change' },
  { value: 'current_price', label: 'Spot Price' },
  { value: 'rsi', label: 'RSI (14)' },
  { value: 'volume_ratio', label: 'Volume Ratio' },
  { value: 'adx', label: 'ADX Strength' },
  { value: 'market_cap_cr', label: 'Market Cap (Cr)' },
  { value: 'pe_ratio', label: 'P/E Ratio' },
  { value: 'pb_ratio', label: 'P/B Ratio' },
  { value: 'roe_pct', label: 'ROE %' },
  { value: 'debt_to_equity', label: 'Debt / Equity' },
  { value: 'sales_growth_pct', label: 'Sales Growth %' },
  { value: 'profit_growth_pct', label: 'Profit Growth %' },
  { value: 'dividend_yield_pct', label: 'Div Yield %' },
  { value: 'lot_size', label: 'F&O Lot Size' },
  { value: 'symbol', label: 'Symbol (A-Z)' },
];

const PRESET_OPTIONS: { value: PriorityPreset; label: string; desc: string }[] = [
  { value: 'balanced', label: 'Balanced (40T / 35F / 25E)', desc: 'Equal multi-pillar conviction' },
  { value: 'technical_first', label: 'Technical Priority (60/20/20)', desc: 'Price & trend breakout first' },
  { value: 'fundamental_first', label: 'Fundamental Priority (20/60/20)', desc: 'Quality ROE & value first' },
  { value: 'event_driven', label: 'Event / News Priority (25/20/55)', desc: 'Earnings & news catalysts first' },
];

const MULTI_SORT_RECIPES: { label: string; sorts: SortCriterion[] }[] = [
  {
    label: 'Total 300 → Tech → Fund',
    sorts: [
      { field: 'total_points', dir: 'desc' },
      { field: 'technical_score', dir: 'desc' },
      { field: 'fundamental_score', dir: 'desc' },
    ],
  },
  {
    label: 'Priority → Tech → Fund',
    sorts: [
      { field: 'priority_score', dir: 'desc' },
      { field: 'technical_score', dir: 'desc' },
      { field: 'fundamental_score', dir: 'desc' },
    ],
  },
  {
    label: 'Events → Tech → Vol',
    sorts: [
      { field: 'event_score', dir: 'desc' },
      { field: 'technical_score', dir: 'desc' },
      { field: 'volume_ratio', dir: 'desc' },
    ],
  },
  {
    label: 'Fund → Low P/E → ROE',
    sorts: [
      { field: 'fundamental_score', dir: 'desc' },
      { field: 'pe_ratio', dir: 'asc' },
      { field: 'roe_pct', dir: 'desc' },
    ],
  },
  {
    label: 'Tech → % Gain → Vol',
    sorts: [
      { field: 'technical_score', dir: 'desc' },
      { field: 'change_pct', dir: 'desc' },
      { field: 'volume_ratio', dir: 'desc' },
    ],
  },
];

interface MultiSortBarProps {
  preset: PriorityPreset;
  onPresetChange: (p: PriorityPreset) => void;
  sortStack: SortCriterion[];
  onSortChange: (sorts: SortCriterion[]) => void;
}

export const MultiSortBar: React.FC<MultiSortBarProps> = ({
  preset,
  onPresetChange,
  sortStack,
  onSortChange,
}) => {
  const handleFieldChange = (index: number, newField: string) => {
    const next = [...sortStack];
    next[index] = { ...next[index], field: newField };
    onSortChange(next);
  };

  const handleToggleDir = (index: number) => {
    const next = [...sortStack];
    next[index] = { ...next[index], dir: next[index].dir === 'desc' ? 'asc' : 'desc' };
    onSortChange(next);
  };

  const handleRemove = (index: number) => {
    if (sortStack.length <= 1) return;
    onSortChange(sortStack.filter((_, i) => i !== index));
  };

  const handleAddSort = () => {
    if (sortStack.length >= 4) return;
    const used = new Set(sortStack.map((s) => s.field));
    const candidate = SORT_FIELD_OPTIONS.find((o) => !used.has(o.value))?.value || 'change_pct';
    onSortChange([...sortStack, { field: candidate, dir: 'desc' }]);
  };

  return (
    <Paper sx={{ p: 1.5, mb: 2, borderRadius: 2.5 }}>
      <Stack spacing={1.25}>
        {/* Row 1: Priority Weight Mode + Quick Recipes */}
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={1.25}
          alignItems={{ xs: 'stretch', md: 'center' }}
          justifyContent="space-between"
        >
          <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap">
            <AutoAwesome sx={{ fontSize: 17, color: 'primary.main' }} />
            <Typography variant="caption" fontWeight={800} color="text.secondary" sx={{ textTransform: 'uppercase' }}>
              Priority Mode:
            </Typography>
            <FormControl size="small" sx={{ minWidth: 230 }}>
              <Select
                value={preset}
                onChange={(e) => onPresetChange(e.target.value as PriorityPreset)}
                sx={{ fontSize: 12.5, fontWeight: 700, height: 32 }}
              >
                {PRESET_OPTIONS.map((opt) => (
                  <MenuItem key={opt.value} value={opt.value} sx={{ fontSize: 12.5 }}>
                    {opt.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Stack>

          <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
            <Typography variant="caption" fontWeight={700} color="text.secondary">
              Quick Multi-Sort:
            </Typography>
            {MULTI_SORT_RECIPES.map((rec) => (
              <Chip
                key={rec.label}
                label={rec.label}
                size="small"
                clickable
                variant="outlined"
                onClick={() => onSortChange(rec.sorts)}
                sx={{ fontSize: 11, fontWeight: 600, height: 24 }}
              />
            ))}
          </Stack>
        </Stack>

        {/* Row 2: Active Multi-Sort Priority Stack */}
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
          <Stack direction="row" alignItems="center" spacing={0.5}>
            <Sort sx={{ fontSize: 16, color: 'text.secondary' }} />
            <Typography variant="caption" fontWeight={800} color="text.secondary" sx={{ textTransform: 'uppercase' }}>
              Multi-Sort Stack:
            </Typography>
          </Stack>

          {sortStack.map((item, idx) => (
            <Box
              key={`${idx}-${item.field}`}
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.5,
                px: 1,
                py: 0.3,
                borderRadius: 2,
                border: '1px solid',
                borderColor: idx === 0 ? 'primary.main' : 'divider',
                bgcolor: idx === 0 ? 'rgba(0,176,255,0.08)' : 'action.hover',
              }}
            >
              <Chip
                label={`#${idx + 1}`}
                size="small"
                color={idx === 0 ? 'primary' : 'default'}
                sx={{ height: 18, fontSize: 10, fontWeight: 900 }}
              />
              <Select
                variant="standard"
                disableUnderline
                value={item.field}
                onChange={(e) => handleFieldChange(idx, e.target.value)}
                sx={{ fontSize: 12, fontWeight: 700, minWidth: 115 }}
              >
                {SORT_FIELD_OPTIONS.map((opt) => (
                  <MenuItem key={opt.value} value={opt.value} sx={{ fontSize: 12 }}>
                    {opt.label}
                  </MenuItem>
                ))}
              </Select>
              <Tooltip title={item.dir === 'desc' ? 'High to Low (click to reverse)' : 'Low to High (click to reverse)'}>
                <IconButton size="small" onClick={() => handleToggleDir(idx)} sx={{ p: 0.25 }}>
                  {item.dir === 'desc' ? (
                    <ArrowDownward sx={{ fontSize: 14, color: 'primary.main' }} />
                  ) : (
                    <ArrowUpward sx={{ fontSize: 14, color: 'warning.main' }} />
                  )}
                </IconButton>
              </Tooltip>
              {sortStack.length > 1 && (
                <IconButton size="small" onClick={() => handleRemove(idx)} sx={{ p: 0.2 }}>
                  <Close sx={{ fontSize: 13 }} />
                </IconButton>
              )}
            </Box>
          ))}

          {sortStack.length < 4 && (
            <Button
              size="small"
              variant="text"
              startIcon={<Add sx={{ fontSize: 15 }} />}
              onClick={handleAddSort}
              sx={{ textTransform: 'none', fontSize: 12, fontWeight: 700 }}
            >
              Add Sort Level
            </Button>
          )}
          <Typography variant="caption" color="text.disabled" sx={{ ml: 'auto !important', display: { xs: 'none', lg: 'block' } }}>
            Tip: Shift + Click any column header to add/toggle multi-sort priority
          </Typography>
        </Stack>
      </Stack>
    </Paper>
  );
};
