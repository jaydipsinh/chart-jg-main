import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Box, Button, CircularProgress, CssBaseline, ThemeProvider, Typography } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { Layout } from './components/Layout';
import { store, toggleTheme } from './store';
import { useAppDispatch, useAppSelector } from './store/hooks';
import { createAppTheme } from './theme/theme';

const DashboardPage = lazy(() => import('./pages/Dashboard'));
const Master300Page = lazy(() => import('./pages/Master300Listing'));
const CoverAllPage = lazy(() => import('./pages/CoverAllListing'));
const FuturesSharesPage = lazy(() => import('./pages/FuturesShares'));
const AllSharesPage = lazy(() => import('./pages/AllShares'));
const TechnicalPage = lazy(() => import('./pages/TechnicalScreener'));
const FundamentalPage = lazy(() => import('./pages/FundamentalScreener'));
const EventsNewsPage = lazy(() => import('./pages/EventsNewsPage'));
const StockDetailPage = lazy(() => import('./pages/StockDetail'));
const WatchlistPage = lazy(() => import('./pages/Watchlist'));
const SettingsPage = lazy(() => import('./pages/Settings'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 60_000,
    },
  },
});

const Spinner = () => (
  <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
    <CircularProgress />
  </Box>
);

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error?: Error }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return (
        <Box sx={{ p: 4, textAlign: 'center', maxWidth: 540, mx: 'auto', mt: 8 }}>
          <Typography variant="h5" fontWeight={800} color="error" gutterBottom>
            Something went wrong
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            {this.state.error?.message || 'Unexpected rendering error.'}
          </Typography>
          <Button variant="contained" onClick={() => (window.location.href = '/')}>
            Reload Dashboard
          </Button>
        </Box>
      );
    }
    return this.props.children;
  }
}

const AppInner: React.FC = () => {
  const dispatch = useAppDispatch();
  const themeMode = useAppSelector((s) => s.ui.themeMode);
  const theme = React.useMemo(() => createAppTheme(themeMode), [themeMode]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter>
        <ErrorBoundary>
          <Layout themeMode={themeMode} onToggleTheme={() => dispatch(toggleTheme())}>
            <Suspense fallback={<Spinner />}>
              <Routes>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/master-300" element={<Master300Page />} />
                <Route path="/cover-all" element={<CoverAllPage />} />
                <Route path="/futures" element={<FuturesSharesPage />} />
                <Route path="/future-stocks" element={<Navigate to="/futures" replace />} />
                <Route path="/all-stocks" element={<AllSharesPage />} />
                <Route path="/technical" element={<TechnicalPage />} />
                <Route path="/fundamental" element={<FundamentalPage />} />
                <Route path="/events-news" element={<EventsNewsPage />} />
                <Route path="/latest-events" element={<Navigate to="/events-news" replace />} />
                <Route path="/stock/:symbol" element={<StockDetailPage />} />
                <Route path="/watchlist" element={<WatchlistPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </Layout>
        </ErrorBoundary>
      </BrowserRouter>
    </ThemeProvider>
  );
};

export default function App() {
  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <AppInner />
      </QueryClientProvider>
    </Provider>
  );
}
