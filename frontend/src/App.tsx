// Root component: theme, global resets, error boundary, backend health
// gate, top navigation bar, and application routing.
//
// Stage 11 additions:
//   - ErrorBoundary wraps the entire router so any rendering crash is
//     replaced by a friendly fallback instead of a blank screen.
//   - useBackendHealth gates the main app behind a WakeUpScreen while
//     the backend cold-starts on Render (the health hook polls
//     /api/health until it responds OK).
//   - GlobalNavBar adds a minimal top bar with the brand and a GitHub
//     link. It occupies its own fixed-height row above the routed
//     content.
//   - Global scrollbar styles are merged into GlobalStyles so every
//     scrollable surface in the app shares the same slim look.
//
// Layout contract for the app shell:
//   #root is a 100%-height flex column.
//     - GlobalNavBar: fixed height (auto).
//     - Main content box: flex: 1, minHeight: 0 (so it can shrink
//       below its content size when the inner Paper scrolls).
//   ChatPage's Container therefore uses height: '100%' instead of
//   height: '100vh' - otherwise it would overflow past the nav bar.
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  Box,
  CssBaseline,
  GlobalStyles,
  ThemeProvider,
  createTheme,
} from '@mui/material';
import ChatPage from './pages/ChatPage';
import ErrorBoundary from './components/common/ErrorBoundary';
import GlobalNavBar from './components/common/GlobalNavBar';
import WakeUpScreen from './components/common/WakeUpScreen';
import { useBackendHealth } from './hooks/useBackendHealth';
import { globalScrollbarStyles } from './styles/scrollbar';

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
      globalScrollbarStyles,
    ]}
  />
);

// Inner shell that owns the health gate and the layout frame. Split out
// from App so the top-level component remains a thin provider wrapper.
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
          <Routes>
            <Route path="/" element={<ChatPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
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