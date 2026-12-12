import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AppBar,
  Autocomplete,
  BottomNavigation,
  BottomNavigationAction,
  Box,
  Chip,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Paper,
  Stack,
  SwipeableDrawer,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import {
  AccountBalance,
  Analytics,
  Bookmarks,
  CandlestickChart,
  DarkMode,
  Dashboard as DashboardIcon,
  EventAvailable,
  GridView,
  Menu as MenuIcon,
  Refresh,
  Search,
  Settings,
  WbSunny,
} from '@mui/icons-material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchMarket,
  fetchStocksList,
  getPreferredProvider,
  refreshBackendCache,
  setPreferredProvider,
  type DataProvider,
} from '../services/api';
import { useAppSelector } from '../store/hooks';
import type { StockItem } from '../types/stock';
import { OneTimeAccessBanner } from './OneTimeAccessBanner';

const DRAWER_W = 248;
const BOTTOM_NAV_H = 58;

interface LayoutProps {
  children: React.ReactNode;
  themeMode: 'dark' | 'light';
  onToggleTheme: () => void;
}

export const Layout: React.FC<LayoutProps> = ({ children, themeMode, onToggleTheme }) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const isDark = themeMode === 'dark';
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const universe = useAppSelector((s) => s.ui.universe);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [provider, setProvider] = useState<DataProvider>(() => getPreferredProvider());

  React.useEffect(() => {
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<DataProvider>).detail;
      if (detail) setProvider(detail);
    };
    window.addEventListener('data-provider-changed', onChange);
    return () => window.removeEventListener('data-provider-changed', onChange);
  }, []);

  const handleToggleProvider = () => {
    const next: DataProvider = provider === 'angel_one' ? 'yfinance' : 'angel_one';
    setProvider(next);
    setPreferredProvider(next);
    queryClient.invalidateQueries();
  };

  const { data: market } = useQuery({
    queryKey: ['market-overview'],
    queryFn: fetchMarket,
    refetchInterval: 60_000,
  });

  const { data: searchPool } = useQuery({
    queryKey: ['global-search-pool', universe],
    queryFn: () => fetchStocksList({ universe, limit: 250, enrich: false }),
    staleTime: 300_000,
  });

  const handleGlobalRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshBackendCache();
      await queryClient.invalidateQueries();
    } finally {
      setRefreshing(false);
    }
  };

  const navGroups = [
    {
      title: 'Core Screener',
      items: [
        { label: 'Priority Dashboard', path: '/', icon: <DashboardIcon /> },
        { label: '300-Pt Master Listing', path: '/master-300', icon: <Analytics />, badge: '300 PT' },
        { label: 'Cover-All Terminal', path: '/cover-all', icon: <GridView />, badge: 'ALL-IN-1' },
      ],
    },
    {
      title: '2 Universe Options',
      items: [
        { label: '1. Futures Share (F&O)', path: '/futures', icon: <Analytics />, badge: 'F&O' },
        { label: '2. All Share (NSE)', path: '/all-stocks', icon: <GridView />, badge: 'ALL' },
      ],
    },
    {
      title: '3 Analysis Pillars',
      items: [
        { label: 'Technical Analysis', path: '/technical', icon: <CandlestickChart /> },
        { label: 'Fundamental Analysis', path: '/fundamental', icon: <AccountBalance /> },
        { label: 'Event & News', path: '/events-news', icon: <EventAvailable />, badge: 'LIVE' },
      ],
    },
    {
      title: 'Tools',
      items: [
        { label: 'Watchlist', path: '/watchlist', icon: <Bookmarks /> },
        { label: 'Settings & API', path: '/settings', icon: <Settings /> },
      ],
    },
  ];

  const isActive = (p: string) => location.pathname === p;

  const go = (p: string) => {
    navigate(p);
    if (isMobile) setMobileOpen(false);
  };

  const drawerBody = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Box sx={{ px: 2, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
        <Typography fontWeight={900} fontSize={14}>
          STOCK AI 4.0
        </Typography>
        <Typography variant="caption" color="text.secondary" fontWeight={600}>
          Tech • Fundamental • Event/News
        </Typography>
      </Box>

      {market?.session && (
        <Box sx={{ px: 1.5, py: 1, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Paper elevation={0} sx={{ p: 1.25, borderRadius: 2, bgcolor: isDark ? 'rgba(0,176,255,0.06)' : '#f8fafc' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography fontSize={10} fontWeight={800} color="text.secondary">
                NSE SESSION
              </Typography>
              <Chip
                label={market.session.status}
                size="small"
                color={market.session.is_open ? 'success' : 'warning'}
                sx={{ height: 17, fontSize: 9.5, fontWeight: 900 }}
              />
            </Stack>
            <Typography fontSize={11} fontWeight={600} mt={0.5} color="text.secondary">
              {market.session.message}
            </Typography>
          </Paper>
        </Box>
      )}

      <List dense sx={{ flex: 1, overflowY: 'auto', px: 1, py: 1 }}>
        {navGroups.map((group, gi) => (
          <Box key={group.title} sx={{ mb: 1 }}>
            {gi > 0 && <Divider sx={{ my: 0.75 }} />}
            <Typography
              variant="overline"
              sx={{ px: 1.25, fontSize: 10, fontWeight: 800, color: 'text.disabled', letterSpacing: 1 }}
            >
              {group.title}
            </Typography>
            {group.items.map((item) => {
              const active = isActive(item.path);
              return (
                <ListItemButton
                  key={item.path}
                  selected={active}
                  onClick={() => go(item.path)}
                  sx={{ borderRadius: 2, my: 0.25 }}
                >
                  <ListItemIcon sx={{ minWidth: 32, color: active ? 'primary.main' : 'text.secondary' }}>
                    {item.icon}
                  </ListItemIcon>
                  <ListItemText
                    primary={item.label}
                    primaryTypographyProps={{ fontSize: 13, fontWeight: active ? 700 : 500 }}
                  />
                  {item.badge && (
                    <Chip label={item.badge} size="small" color="primary" variant="outlined" sx={{ height: 17, fontSize: 9.5, fontWeight: 800 }} />
                  )}
                </ListItemButton>
              );
            })}
          </Box>
        ))}
      </List>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          zIndex: theme.zIndex.drawer + 1,
          bgcolor: isDark ? 'rgba(11,17,32,0.9)' : 'rgba(255,255,255,0.92)',
          backdropFilter: 'blur(16px)',
          color: 'text.primary',
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Toolbar variant="dense" sx={{ minHeight: 58, px: { xs: 1, sm: 2 }, gap: 1 }}>
          <IconButton edge="start" onClick={() => setMobileOpen(!mobileOpen)} sx={{ display: { md: 'none' } }}>
            <MenuIcon />
          </IconButton>

          <Stack direction="row" alignItems="center" spacing={1} sx={{ cursor: 'pointer' }} onClick={() => navigate('/')}>
            <Analytics color="primary" />
            <Typography fontWeight={900} fontSize={14} sx={{ display: { xs: 'none', sm: 'block' } }}>
              STOCK AI
            </Typography>
          </Stack>

          <Box sx={{ flexGrow: 1 }} />

          <Autocomplete
            size="small"
            options={(searchPool?.stocks || []) as StockItem[]}
            getOptionLabel={(o) => `${o.symbol} — ${o.name}`}
            onChange={(_, val) => {
              if (val) navigate(`/stock/${val.symbol}`);
            }}
            sx={{ width: { xs: 150, sm: 240, md: 300 } }}
            renderInput={(params) => (
              <TextField
                {...params}
                placeholder="Jump to stock 360°…"
                InputProps={{
                  ...params.InputProps,
                  startAdornment: <Search sx={{ fontSize: 16, color: 'text.disabled', mr: 0.5 }} />,
                  sx: { fontSize: 12.5, height: 34, borderRadius: 2 },
                }}
              />
            )}
          />

          {market?.nifty_price != null && (
            <Chip
              size="small"
              label={`NIFTY ${market.nifty_price.toLocaleString('en-IN', { maximumFractionDigits: 0 })} (${(market.nifty_change_pct ?? 0) >= 0 ? '+' : ''}${market.nifty_change_pct?.toFixed(2) ?? '0.00'}%)`}
              color={(market.nifty_change_pct ?? 0) >= 0 ? 'success' : 'error'}
              variant="outlined"
              sx={{ display: { xs: 'none', lg: 'inline-flex' }, fontWeight: 800, fontSize: 11.5 }}
            />
          )}

          <Tooltip title="Click to switch Live Data Feed (Angel One SmartAPI / Yahoo Finance)">
            <Chip
              size="small"
              clickable
              color={provider === 'angel_one' ? 'secondary' : 'info'}
              label={provider === 'angel_one' ? 'Angel One' : 'Yahoo Live'}
              onClick={handleToggleProvider}
              sx={{ fontWeight: 800, fontSize: 11 }}
            />
          </Tooltip>

          <Tooltip title="Force Refresh Live Cache">
            <IconButton size="small" onClick={handleGlobalRefresh} disabled={refreshing}>
              <Refresh fontSize="small" />
            </IconButton>
          </Tooltip>

          <Tooltip title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}>
            <IconButton size="small" onClick={onToggleTheme}>
              {isDark ? <WbSunny fontSize="small" /> : <DarkMode fontSize="small" />}
            </IconButton>
          </Tooltip>
        </Toolbar>
      </AppBar>

      <Drawer
        variant="permanent"
        sx={{
          width: DRAWER_W,
          flexShrink: 0,
          display: { xs: 'none', md: 'block' },
          '& .MuiDrawer-paper': {
            width: DRAWER_W,
            boxSizing: 'border-box',
            mt: '58px',
            height: 'calc(100% - 58px)',
          },
        }}
      >
        {drawerBody}
      </Drawer>

      <SwipeableDrawer
        variant="temporary"
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        onOpen={() => setMobileOpen(true)}
        sx={{ display: { xs: 'block', md: 'none' }, '& .MuiDrawer-paper': { width: DRAWER_W } }}
      >
        {drawerBody}
      </SwipeableDrawer>

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          mt: '58px',
          mb: { xs: `${BOTTOM_NAV_H}px`, md: 0 },
          minWidth: 0,
          p: { xs: 1.25, sm: 2, md: 2.5 },
        }}
      >
        <OneTimeAccessBanner />
        {children}
      </Box>

      {isMobile && (
        <Paper
          elevation={6}
          sx={{ position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: theme.zIndex.appBar, height: BOTTOM_NAV_H }}
        >
          <BottomNavigation
            showLabels
            value={
              location.pathname === '/'
                ? 0
                : location.pathname === '/futures'
                ? 1
                : location.pathname === '/all-stocks'
                ? 2
                : location.pathname === '/events-news'
                ? 3
                : -1
            }
            onChange={(_, v) => {
              const paths = ['/', '/futures', '/all-stocks', '/events-news'];
              if (paths[v]) navigate(paths[v]);
            }}
          >
            <BottomNavigationAction label="Priority" icon={<DashboardIcon />} />
            <BottomNavigationAction label="Futures" icon={<Analytics />} />
            <BottomNavigationAction label="All NSE" icon={<GridView />} />
            <BottomNavigationAction label="Events" icon={<EventAvailable />} />
          </BottomNavigation>
        </Paper>
      )}
    </Box>
  );
};
