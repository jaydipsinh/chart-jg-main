import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Chip,
  IconButton,
  LinearProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material';
import {
  ArrowDownward,
  ArrowForward,
  ArrowUpward,
  Star,
  StarBorder,
} from '@mui/icons-material';
import type { PillarType, SortCriterion, StockItem, UniverseType } from '../types/stock';

interface ColumnDef {
  id: string;
  label: string;
  align?: 'left' | 'right' | 'center';
  sortField?: string;
  minWidth?: number;
  render: (row: StockItem) => React.ReactNode;
}

const scoreChipColor = (val: number | null | undefined, max = 100): 'success' | 'warning' | 'error' | 'default' => {
  if (val == null) return 'default';
  const pct = (val / max) * 100;
  if (pct >= 72) return 'success';
  if (pct >= 48) return 'warning';
  return 'error';
};

const fmtNum = (val: number | null | undefined, digits = 2, suffix = ''): string =>
  val == null ? '—' : `${val.toLocaleString('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: digits > 0 ? Math.min(digits, 2) : 0 })}${suffix}`;

interface PriorityStockTableProps {
  stocks: StockItem[];
  loading?: boolean;
  universe: UniverseType;
  pillar: PillarType;
  sortStack: SortCriterion[];
  onSortStackChange: (sorts: SortCriterion[]) => void;
  total: number;
  page: number; // 1-indexed from API
  rowsPerPage: number;
  onPageChange: (nextPage1Based: number) => void;
  onRowsPerPageChange: (nextLimit: number) => void;
  watchlistSymbols: Set<string>;
  onToggleWatchlist: (symbol: string) => void;
}

export const PriorityStockTable: React.FC<PriorityStockTableProps> = ({
  stocks,
  loading,
  universe,
  pillar,
  sortStack,
  onSortStackChange,
  total,
  page,
  rowsPerPage,
  onPageChange,
  onRowsPerPageChange,
  watchlistSymbols,
  onToggleWatchlist,
}) => {
  const navigate = useNavigate();
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const handleHeaderClick = (e: React.MouseEvent, field?: string) => {
    if (!field) return;
    const existingIdx = sortStack.findIndex((s) => s.field === field);
    if (e.shiftKey) {
      if (existingIdx >= 0) {
        const next = [...sortStack];
        next[existingIdx] = {
          ...next[existingIdx],
          dir: next[existingIdx].dir === 'desc' ? 'asc' : 'desc',
        };
        onSortStackChange(next);
      } else if (sortStack.length < 4) {
        onSortStackChange([...sortStack, { field, dir: 'desc' }]);
      }
      return;
    }

    if (existingIdx === 0) {
      const next = [...sortStack];
      next[0] = { ...next[0], dir: next[0].dir === 'desc' ? 'asc' : 'desc' };
      onSortStackChange(next);
    } else {
      const rest = sortStack.filter((s) => s.field !== field).slice(0, 2);
      onSortStackChange([{ field, dir: 'desc' }, ...rest]);
    }
  };

  const coreCols: ColumnDef[] = [
    {
      id: 'symbol',
      label: 'Stock',
      minWidth: 165,
      sortField: 'symbol',
      render: (r) => (
        <Stack direction="row" alignItems="center" spacing={0.75}>
          <Tooltip title={watchlistSymbols.has(r.symbol) ? 'Remove from Watchlist' : 'Add to Watchlist'}>
            <IconButton
              size="small"
              onClick={(e) => {
                e.stopPropagation();
                onToggleWatchlist(r.symbol);
              }}
              sx={{ p: 0.25 }}
            >
              {watchlistSymbols.has(r.symbol) ? (
                <Star sx={{ fontSize: 16, color: 'warning.main' }} />
              ) : (
                <StarBorder sx={{ fontSize: 16, color: 'text.disabled' }} />
              )}
            </IconButton>
          </Tooltip>
          <Box>
            <Stack direction="row" alignItems="center" spacing={0.5}>
              <Typography fontWeight={800} fontSize={13} color="primary.main">
                {r.symbol}
              </Typography>
              {r.fo_eligible && (
                <Chip label="F&O" size="small" sx={{ height: 15, fontSize: 9, fontWeight: 800, bgcolor: 'rgba(0,176,255,0.14)', color: 'info.main' }} />
              )}
            </Stack>
            <Typography variant="caption" color="text.secondary" noWrap sx={{ maxWidth: 135, display: 'block', fontSize: 10.5 }}>
              {r.name}
            </Typography>
          </Box>
        </Stack>
      ),
    },
    {
      id: 'total_points',
      label: 'Total /300',
      align: 'center',
      sortField: 'total_points',
      minWidth: 95,
      render: (r) => (
        <Chip
          label={r.total_points != null ? `${Math.round(r.total_points)}/300` : '—'}
          size="small"
          color={scoreChipColor(r.total_points, 300)}
          sx={{ fontWeight: 900, minWidth: 62 }}
        />
      ),
    },
    {
      id: 'priority_score',
      label: 'Priority /100',
      align: 'center',
      sortField: 'priority_score',
      minWidth: 92,
      render: (r) => (
        <Chip
          label={r.priority_score != null ? `${r.priority_score.toFixed(0)}` : '—'}
          size="small"
          variant="outlined"
          color={scoreChipColor(r.priority_score)}
          sx={{ fontWeight: 900, minWidth: 44 }}
        />
      ),
    },
    {
      id: 'current_price',
      label: 'Spot (₹)',
      align: 'right',
      sortField: 'current_price',
      minWidth: 95,
      render: (r) => (
        <Box>
          <Typography fontWeight={800} fontSize={13}>
            {r.current_price != null ? `₹${fmtNum(r.current_price)}` : '—'}
          </Typography>
          <Typography
            variant="caption"
            fontWeight={700}
            color={(r.change_pct ?? 0) >= 0 ? 'success.main' : 'error.main'}
          >
            {r.change_pct != null ? `${r.change_pct >= 0 ? '+' : ''}${r.change_pct.toFixed(2)}%` : '—'}
          </Typography>
        </Box>
      ),
    },
  ];

  const pillarScoreCols: ColumnDef[] = [
    {
      id: 'technical_score',
      label: 'Tech /100',
      align: 'center',
      sortField: 'technical_score',
      minWidth: 85,
      render: (r) => (
        <Chip
          label={r.technical_score != null ? `${r.technical_score}` : '—'}
          size="small"
          variant="outlined"
          color={scoreChipColor(r.technical_score)}
          sx={{ fontWeight: 800, minWidth: 42 }}
        />
      ),
    },
    {
      id: 'fundamental_score',
      label: 'Fund /100',
      align: 'center',
      sortField: 'fundamental_score',
      minWidth: 85,
      render: (r) => (
        <Chip
          label={r.fundamental_score != null ? `${r.fundamental_score}` : '—'}
          size="small"
          variant="outlined"
          color={scoreChipColor(r.fundamental_score)}
          sx={{ fontWeight: 800, minWidth: 42 }}
        />
      ),
    },
    {
      id: 'event_score',
      label: 'Event /100',
      align: 'center',
      sortField: 'event_score',
      minWidth: 85,
      render: (r) => (
        <Chip
          label={r.event_score != null ? `${r.event_score}` : '—'}
          size="small"
          variant="outlined"
          color={scoreChipColor(r.event_score)}
          sx={{ fontWeight: 800, minWidth: 42 }}
        />
      ),
    },
  ];

  const fnoCols: ColumnDef[] = universe === 'futures' ? [
    {
      id: 'future_price',
      label: 'Future / Basis',
      align: 'right',
      sortField: 'basis_pct',
      minWidth: 105,
      render: (r) => (
        <Box>
          <Typography fontWeight={700} fontSize={12.5}>
            {r.future_price != null ? `₹${fmtNum(r.future_price)}` : '—'}
          </Typography>
          <Typography variant="caption" color={(r.basis_pct ?? 0) >= 0 ? 'success.main' : 'error.main'}>
            {r.basis_pct != null ? `${r.basis_pct >= 0 ? '+' : ''}${r.basis_pct.toFixed(2)}%` : '—'}
          </Typography>
        </Box>
      ),
    },
    {
      id: 'lot_size',
      label: 'Lot / Margin',
      align: 'right',
      sortField: 'lot_size',
      minWidth: 105,
      render: (r) => (
        <Box>
          <Typography fontWeight={700} fontSize={12}>
            {r.lot_size ? `${r.lot_size.toLocaleString('en-IN')}` : '—'}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {r.est_margin ? `₹${Math.round(r.est_margin / 1000)}K` : '—'}
          </Typography>
        </Box>
      ),
    },
  ] : [];

  const technicalCols: ColumnDef[] = [
    {
      id: 'signal',
      label: 'Tech Signal',
      align: 'center',
      minWidth: 105,
      render: (r) => (
        <Chip
          label={r.signal || 'NO DATA'}
          size="small"
          color={r.signal?.includes('BUY') ? 'success' : r.signal === 'SELL' ? 'error' : 'default'}
          sx={{ fontWeight: 800, fontSize: 10.5 }}
        />
      ),
    },
    {
      id: 'rsi',
      label: 'RSI / Vol',
      align: 'right',
      sortField: 'rsi',
      minWidth: 85,
      render: (r) => (
        <Box>
          <Typography fontWeight={700} fontSize={12.5}>
            {r.rsi != null ? r.rsi.toFixed(1) : '—'}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {r.volume_ratio != null ? `${r.volume_ratio.toFixed(2)}x` : '—'}
          </Typography>
        </Box>
      ),
    },
    {
      id: 'target_sl',
      label: 'Target / SL',
      align: 'right',
      minWidth: 100,
      render: (r) => (
        <Box>
          <Typography fontWeight={700} fontSize={12} color="success.main">
            {r.target_price ? `₹${fmtNum(r.target_price)}` : '—'}
          </Typography>
          <Typography variant="caption" color="error.main">
            {r.stop_loss ? `SL ₹${fmtNum(r.stop_loss)}` : '—'}
          </Typography>
        </Box>
      ),
    },
  ];

  const fundamentalCols: ColumnDef[] = [
    {
      id: 'pe_roe',
      label: 'P/E & ROE%',
      align: 'right',
      sortField: 'roe_pct',
      minWidth: 95,
      render: (r) => (
        <Box>
          <Typography fontWeight={700} fontSize={12.5}>
            PE {r.pe_ratio != null ? r.pe_ratio.toFixed(1) : '—'}
          </Typography>
          <Typography variant="caption" color={(r.roe_pct ?? 0) >= 15 ? 'success.main' : 'text.secondary'}>
            ROE {r.roe_pct != null ? `${r.roe_pct.toFixed(1)}%` : '—'}
          </Typography>
        </Box>
      ),
    },
    {
      id: 'growth_de',
      label: 'Rev/PAT Gr%',
      align: 'right',
      sortField: 'profit_growth_pct',
      minWidth: 100,
      render: (r) => (
        <Box>
          <Typography fontWeight={700} fontSize={12}>
            S {r.sales_growth_pct != null ? `${r.sales_growth_pct.toFixed(1)}%` : '—'}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            D/E {r.debt_to_equity != null ? r.debt_to_equity.toFixed(2) : '—'}
          </Typography>
        </Box>
      ),
    },
  ];

  const eventCols: ColumnDef[] = [
    {
      id: 'latest_event',
      label: 'Event & News Catalyst',
      align: 'left',
      minWidth: 230,
      render: (r) => (
        <Box sx={{ maxWidth: 260 }}>
          <Stack direction="row" spacing={0.5} alignItems="center" mb={0.25}>
            <Chip
              label={r.event_sentiment || 'NEUTRAL'}
              size="small"
              color={r.event_sentiment === 'POSITIVE' ? 'success' : r.event_sentiment === 'NEGATIVE' ? 'error' : 'default'}
              sx={{ height: 16, fontSize: 9, fontWeight: 800 }}
            />
            <Typography variant="caption" fontWeight={700} color="primary.main" noWrap>
              {r.event_category}
            </Typography>
          </Stack>
          <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', fontSize: 11 }}>
            {r.latest_event_headline || '—'}
          </Typography>
        </Box>
      ),
    },
  ];

  const tailCol: ColumnDef = {
    id: 'action',
    label: '360°',
    align: 'center',
    minWidth: 60,
    render: (r) => (
      <IconButton
        size="small"
        color="primary"
        onClick={(e) => {
          e.stopPropagation();
          navigate(`/stock/${r.symbol}`);
        }}
      >
        <ArrowForward fontSize="small" />
      </IconButton>
    ),
  };

  let columns: ColumnDef[] = [...coreCols, ...pillarScoreCols];
  if (pillar === 'master_300') {
    columns = [
      ...coreCols,
      ...pillarScoreCols,
      ...fnoCols,
      ...technicalCols,
      ...fundamentalCols,
      {
        id: 'mcap_sector',
        label: 'MCap / Sector',
        align: 'right',
        sortField: 'market_cap_cr',
        minWidth: 135,
        render: (r) => (
          <Box>
            <Typography fontWeight={700} fontSize={12}>
              {r.market_cap_cr != null ? `₹${Math.round(r.market_cap_cr).toLocaleString('en-IN')} Cr` : '—'}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap>
              {r.sector}
            </Typography>
          </Box>
        ),
      },
      ...eventCols,
      tailCol,
    ];
  } else if (pillar === 'technical') {
    columns = [...coreCols, ...fnoCols, ...technicalCols, pillarScoreCols[0], tailCol];
  } else if (pillar === 'fundamental') {
    columns = [...coreCols, pillarScoreCols[1], ...fundamentalCols, pillarScoreCols[0], tailCol];
  } else if (pillar === 'events') {
    columns = [...coreCols, pillarScoreCols[2], ...eventCols, pillarScoreCols[0], tailCol];
  } else {
    columns = [...coreCols, ...pillarScoreCols, ...fnoCols, ...technicalCols.slice(0, 2), ...fundamentalCols.slice(0, 1), ...eventCols, tailCol];
  }

  return (
    <Paper sx={{ width: '100%', overflow: 'hidden', borderRadius: 2.5 }}>
      {loading && <LinearProgress />}
      <TableContainer sx={{ maxHeight: { xs: '65vh', sm: '72vh', md: '75vh' }, overflow: 'auto' }}>
        <Table stickyHeader size="small">
          <TableHead>
            <TableRow>
              {columns.map((col) => {
                const sortIdx = col.sortField ? sortStack.findIndex((s) => s.field === col.sortField) : -1;
                const sortItem = sortIdx >= 0 ? sortStack[sortIdx] : null;
                return (
                  <TableCell
                    key={col.id}
                    align={col.align || 'left'}
                    onClick={(e) => handleHeaderClick(e, col.sortField)}
                    sx={{
                      minWidth: col.minWidth,
                      cursor: col.sortField ? 'pointer' : 'default',
                      userSelect: 'none',
                      whiteSpace: 'nowrap',
                      bgcolor: isDark ? '#0f172a' : '#f8faff',
                      borderBottom: '2px solid',
                      borderColor: 'divider',
                      '&:hover': col.sortField ? { color: 'primary.main' } : {},
                    }}
                  >
                    <Stack
                      direction="row"
                      spacing={0.4}
                      alignItems="center"
                      justifyContent={col.align === 'right' ? 'flex-end' : col.align === 'center' ? 'center' : 'flex-start'}
                    >
                      <span>{col.label}</span>
                      {sortItem && (
                        <Chip
                          size="small"
                          color="primary"
                          label={`#${sortIdx + 1}`}
                          icon={sortItem.dir === 'desc' ? <ArrowDownward sx={{ fontSize: '11px !important' }} /> : <ArrowUpward sx={{ fontSize: '11px !important' }} />}
                          sx={{ height: 17, fontSize: 9.5, fontWeight: 900, '& .MuiChip-label': { px: 0.5 } }}
                        />
                      )}
                    </Stack>
                  </TableCell>
                );
              })}
            </TableRow>
          </TableHead>
          <TableBody>
            {stocks.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length} align="center" sx={{ py: 6 }}>
                  <Typography variant="body2" color="text.secondary">
                    {loading ? 'Loading live stock priority matrix…' : 'No stocks match your current filters.'}
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              stocks.map((row) => (
                <TableRow
                  key={row.symbol}
                  hover
                  onClick={() => navigate(`/stock/${row.symbol}`)}
                  sx={{ cursor: 'pointer' }}
                >
                  {columns.map((col) => (
                    <TableCell key={col.id} align={col.align || 'left'}>
                      {col.render(row)}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <TablePagination
        component="div"
        count={total}
        page={Math.max(0, page - 1)}
        onPageChange={(_, p) => onPageChange(p + 1)}
        rowsPerPage={rowsPerPage}
        onRowsPerPageChange={(e) => onRowsPerPageChange(parseInt(e.target.value, 10))}
        rowsPerPageOptions={[25, 50, 100]}
      />
    </Paper>
  );
};
