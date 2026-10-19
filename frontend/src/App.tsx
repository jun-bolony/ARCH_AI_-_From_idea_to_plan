// Root component: theme, global resets, error boundary, backend health
// gate, top navigation bar, and application routing.
//
// Stage 11 additions:
//   - ErrorBoundary wraps the entire router.
//   - useBackendHealth gates the main app behind a WakeUpScreen.
//   - GlobalNavBar adds a minimal top bar.
//   - Global scrollbar styles are merged into GlobalStyles.
//
// Layout contract for the app shell:
//   #root is a 100%-height flex column.
//     - GlobalNavBar: fixed height (auto).
//     - Main content box: flex: 1, minHeight: 0.
//   ChatPage's Container uses height: '100%' instead of 'height: 100vh'.
//
// Stage 13 (Final polish and adaptivity):
//   - ChatPage is loaded via React.lazy inside a Suspense boundary whose
//     fallback is LoadingSpinner (fullScreen variant).
//
// Search highlight styles (new):
//   - GlobalStyles now also provides the CSS for the <mark> elements
//     emitted by the Search Session highlighters (see the constants
//     section below). Both the rehype-based Markdown highlighter and
//     the HighlightedText component rely on these styles.
import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  Box,
  CssBaseline,
  GlobalStyles,
  ThemeProvider,
  createTheme,
} from '@mui/material';
import ErrorBoundary from './components/common/ErrorBoundary';
import GlobalNavBar from './components/common/GlobalNavBar';
import LoadingSpinner from './components/common/LoadingSpinner';
import WakeUpScreen from './components/common/WakeUpScreen';
import { useBackendHealth } from './hooks/useBackendHealth';
import { globalScrollbarStyles } from './styles/scrollbar';

// Stage 13: lazy-loaded page component.
const ChatPage = lazy(() => import('./pages/ChatPage'));

const theme = createTheme({
  palette: {
    mode: 'dark',
  },
});

const globalStyles = (
  <GlobalStyles
    styles={[
      {
        'html, body, #root': {
          height: '100%',
          margin: 0,
          padding: 0,
        },
        body: {
          overflow: 'hidden',
        },
      },
      // Search Session highlight styles.
      //
      // mark[data-search-match]           : ordinary match (soft yellow).
      // mark[data-search-match].current-match : the mark targeted by the
      //                                      prev/next navigator
      //                                      (saturated orange).
      //
      // The `.current-match` class is managed imperatively by ChatPage
      // because the current match is determined from the rendered DOM
      // (single source of truth) and not from any prop that could be
      // threaded to every consumer. Using a class selector (rather than
      // inline styles) keeps the two components (HighlightedText and
      // rehypeSearchHighlight) free of duplicated styling logic.
      {
        'mark[data-search-match]': {
          backgroundColor: 'rgba(255, 213, 79, 0.35)',
          color: 'inherit',
          padding: 0,
          borderRadius: '2px',
        },
        'mark[data-search-match].current-match': {
          backgroundColor: '#ffa726',
          color: '#000',
        },
      },
      globalScrollbarStyles,
    ]}
  />
);

// Inner shell that owns the health gate and the layout frame.
function AppShell() {
  const { isBackendReady, elapsedSeconds } = useBackendHealth();

  return (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <GlobalNavBar />
      <Box
        component="main"
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {isBackendReady ? (
          <Suspense
            fallback={<LoadingSpinner fullScreen label="Loading chat..." />}
          >
            <Routes>
              <Route path="/" element={<ChatPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        ) : (
          <WakeUpScreen elapsedSeconds={elapsedSeconds} />
        )}
      </Box>
    </Box>
  );
}

function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {globalStyles}
      <ErrorBoundary>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </ErrorBoundary>
    </ThemeProvider>
  );
}

export default App;