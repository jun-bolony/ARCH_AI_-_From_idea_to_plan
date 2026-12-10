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
//     - Main content box: flex: 1, minHeight: 0, width: 100%.
//   ChatPage's Container uses height: '100%' instead of 'height: 100vh'.
//
// v0.15.4 (production-only React error #321 fix):
//   - ChatPage is imported STATICALLY. The lazy-loading variant produced a
//     separate Vite chunk (ChatPage-<hash>.js), and in production behind the
//     VPN proxy that chunk was served with a mismatched React instance:
//     useState inside ChatPage threw "Invalid hook call" (minified as
//     error #321). Local dev (single bundle, no proxy) never reproduced it.
//   - Collapsing ChatPage into the main bundle removes the chunk boundary
//     that the proxy could desynchronize. To restore lazy loading later,
//     reintroduce React.lazy here AND make the proxy serve the HTML entry
//     and all hashed assets atomically (no stale-chunk caching).
//   - LoadingSpinner, lazy and Suspense are intentionally not imported any
//     more; they were only used by the Suspense fallback.
//
// v0.16.2 (chat state lifted into AppShell):
//   - messages / isStreaming / promptSettings were lifted from ChatPage so
//     that sessionStats can be computed once and rendered by GlobalNavBar's
//     central SessionDashboard without prop-drilling through routes.
//   - preferenceProfile is also derived here and passed down so both
//     GlobalNavBar ("personalized" flag) and ChatPage (preferenceBlock)
//     read the same source of truth.
//   - Auto-save to sessionStorage moves here: only the top-level owner of
//     the message history should persist it.
//   - Search highlight styles (<mark>) remain global: the Search Session
//     highlighters use them from both Markdown (rehype) and plain-text
//     paths, so they must live in GlobalStyles.
//
// v0.16.9 (toolbar actions moved to GlobalNavBar):
//   - UI states related to the top toolbar (filters, selection mode,
//     dialogs, import, selected model) are now lifted to AppShell so
//     GlobalNavBar can trigger them while ChatPage remains a pure
//     orchestrator of the chat feed.
//   - lastPlanMermaidCode is computed here from messages.
//
// v0.17.5 (streaming stop moved into ChatInput):
//   - The onStop prop is no longer passed to GlobalNavBar; the stop
//     control now lives inside ChatInput and uses ChatPage's internal
//     handler backed by the same abortControllerRef.
//
// v0.18.1 (ARCH visual refresh):
//   - Adds the blue gradient canvas and a coordinated dark-blue palette.
//   - Keeps all state ownership, persistence, routing and API contracts.
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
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
import WakeUpScreen from './components/common/WakeUpScreen';
import ChatPage from './pages/ChatPage';
import { useBackendHealth } from './hooks/useBackendHealth';
import { globalScrollbarStyles } from './styles/scrollbar';
import { loadHistory, saveHistory } from './utils/sessionStorage';
import { loadPromptSettings, savePromptSettings } from './utils/promptStorage';
import { computePreferenceProfile } from './utils/preferences';
import { DEFAULT_FILTERS, countActiveFilters } from './utils/chatFilters';
import type { ChatFilters } from './utils/chatFilters';
import type { ImportResult } from './utils/importFormats';
import { parseProjectResponse } from './utils/parseProjectPlan';
import { planToMermaid } from './utils/exportFormats';
import { AVAILABLE_MODELS } from './types/chat';
import type { UIMessage } from './types/chat';
import type { PromptSettings } from './utils/promptStorage';

const PAGE_GRADIENT =
<<<<<<< HEAD
  'linear-gradient(112deg, #566C88 0%, #05264F 55%, #000C19 100%)';
=======
  'linear-gradient(112deg, #566C88 0%, #2B4769 27%, #05264F 49%, #05264F 74%, #000C19 100%)';
>>>>>>> b66f7e8bc40feb144276842c3e332c4cace0f7ff

const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: {
      main: '#8fbce3',
      light: '#b9dcf8',
      dark: '#4e82b1',
      contrastText: '#071d35',
    },
    background: {
      default: '#05264f',
      paper: '#27456b',
    },
    text: {
      primary: '#f5f8fc',
      secondary: 'rgba(230, 239, 249, 0.74)',
      disabled: 'rgba(220, 232, 244, 0.38)',
    },
    divider: 'rgba(181, 204, 228, 0.28)',
    error: {
      main: '#ff777e',
    },
    warning: {
      main: '#e5bd86',
    },
  },
  components: {
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
        },
      },
    },
  },
});

const globalStyles = (
  <GlobalStyles
    styles={[
      {
        'html, body, #root': {
          height: '100%',
          width: '100%',
          margin: 0,
          padding: 0,
        },
        body: {
          overflow: 'hidden',
          background: PAGE_GRADIENT,
          backgroundAttachment: 'fixed',
          color: '#f5f8fc',
        },
        '#root': {
          background: 'transparent',
        },
      },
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

function AppShell() {
  const [messages, setMessages] = useState<UIMessage[]>(() => loadHistory());
  const [isStreaming, setIsStreaming] = useState(false);
  const [promptSettings, setPromptSettings] = useState<PromptSettings>(() =>
    loadPromptSettings(),
  );

  // Lifted UI state (v0.16.9)
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [selectedModel, setSelectedModel] = useState<string>(
    AVAILABLE_MODELS[0].value,
  );
  const [filters, setFilters] = useState<ChatFilters>(() => ({
    ...DEFAULT_FILTERS,
  }));
  const [isFilterSidebarOpen, setIsFilterSidebarOpen] = useState(false);
  const [isPromptDialogOpen, setIsPromptDialogOpen] = useState(false);
  const [isMermaidDialogOpen, setIsMermaidDialogOpen] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedMessageIds, setSelectedMessageIds] = useState<Set<string>>(
    new Set(),
  );
  const [pendingImport, setPendingImport] = useState<ImportResult | null>(null);
  const [importId, setImportId] = useState(0);

  const abortControllerRef = useRef<AbortController | null>(null);

  const { isBackendReady, elapsedSeconds } = useBackendHealth();

  // Auto-save the chat history to sessionStorage whenever messages change
  // and no stream is in flight.
  useEffect(() => {
    if (!isStreaming) {
      saveHistory(messages);
    }
  }, [messages, isStreaming]);

  const preferenceProfile = useMemo(
    () => computePreferenceProfile(messages),
    [messages],
  );

  const sessionStats = useMemo(() => {
    const withMetrics = messages.filter(
      (m) => m.role === 'assistant' && !m.isStreaming && m.metrics,
    );
    if (withMetrics.length === 0) {
      return null;
    }

    let totalLatency = 0;
    let totalTokens = 0;
    let likedCount = 0;
    let dislikedCount = 0;

    for (const m of withMetrics) {
      const metrics = m.metrics;
      if (!metrics) {
        continue;
      }
      totalLatency += metrics.latencyMs;
      totalTokens += metrics.totalTokens;
      if (m.feedback === 'saved') {
        likedCount += 1;
      } else if (m.feedback === 'dismissed') {
        dislikedCount += 1;
      }
    }

    return {
      avgLatencyMs: Math.round(totalLatency / withMetrics.length),
      totalTokens,
      likedCount,
      dislikedCount,
      ratedCount: likedCount + dislikedCount,
    };
  }, [messages]);

  const lastPlanMermaidCode = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const msg = messages[i];
      if (msg.role === 'assistant' && !msg.isStreaming) {
        const parsed = parseProjectResponse(msg.content);
        if (parsed?.kind === 'plan') {
          return planToMermaid(parsed);
        }
      }
    }
    return null;
  }, [messages]);

  const handleApplyPrompt = useCallback(
    (prompt: string, templateId: string): void => {
      const nextSettings: PromptSettings = { prompt, templateId };
      setPromptSettings(nextSettings);
      savePromptSettings(nextSettings);
    },
    [],
  );

  const applyImportedSession = useCallback((result: ImportResult) => {
    setMessages(result.messages);
    setSelectionMode(false);
    setSelectedMessageIds(new Set());
    setFilters({ ...DEFAULT_FILTERS });
    setIsFilterSidebarOpen(false);
    setImportId((prev) => prev + 1);
    const restoredModel = result.messages.find(
      (m) => m.role === 'assistant' && m.modelId,
    )?.modelId;
    if (restoredModel) {
      setSelectedModel(restoredModel);
    }
    setSuccessMessage(`Imported ${result.messages.length} message(s).`);
  }, []);

  const handleImport = useCallback(
    (result: ImportResult) => {
      if (messages.length === 0) {
        applyImportedSession(result);
      } else {
        setPendingImport(result);
      }
    },
    [messages.length, applyImportedSession],
  );

  const handleConfirmImport = useCallback(() => {
    if (!pendingImport) {
      return;
    }
    applyImportedSession(pendingImport);
    setPendingImport(null);
  }, [pendingImport, applyImportedSession]);

  const handleCancelImport = useCallback(() => {
    setPendingImport(null);
  }, []);

  return (
    <Box
      sx={{
        height: '100%',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        background: PAGE_GRADIENT,
      }}
    >
      <GlobalNavBar
        personalized={preferenceProfile.ready}
        sessionStats={sessionStats}
        isStreaming={isStreaming}
        messagesLength={messages.length}
        onToggleFilters={() => setIsFilterSidebarOpen((prev) => !prev)}
        activeFilterCount={countActiveFilters(filters)}
        isFilterSidebarOpen={isFilterSidebarOpen}
        onOpenMermaidDialog={() => setIsMermaidDialogOpen(true)}
        hasMermaidCode={lastPlanMermaidCode !== null}
        onMainExportClick={() => {
          setSelectedMessageIds(new Set(messages.map((m) => m.id)));
          setSelectionMode(true);
        }}
        onImport={handleImport}
        onImportError={setErrorMessage}
        onOpenPromptDialog={() => setIsPromptDialogOpen(true)}
      />
      <Box
        component="main"
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          width: '100%',
          maxWidth: 'none',
          background: 'transparent',
        }}
      >
        {isBackendReady ? (
          <Routes>
            <Route
              path="/"
              element={
                <ChatPage
                  messages={messages}
                  setMessages={setMessages}
                  isStreaming={isStreaming}
                  setIsStreaming={setIsStreaming}
                  promptSettings={promptSettings}
                  onApplyPrompt={handleApplyPrompt}
                  preferenceProfile={preferenceProfile}
                  errorMessage={errorMessage}
                  setErrorMessage={setErrorMessage}
                  successMessage={successMessage}
                  setSuccessMessage={setSuccessMessage}
                  selectedModel={selectedModel}
                  setSelectedModel={setSelectedModel}
                  filters={filters}
                  setFilters={setFilters}
                  isFilterSidebarOpen={isFilterSidebarOpen}
                  setIsFilterSidebarOpen={setIsFilterSidebarOpen}
                  isPromptDialogOpen={isPromptDialogOpen}
                  setIsPromptDialogOpen={setIsPromptDialogOpen}
                  isMermaidDialogOpen={isMermaidDialogOpen}
                  setIsMermaidDialogOpen={setIsMermaidDialogOpen}
                  selectionMode={selectionMode}
                  setSelectionMode={setSelectionMode}
                  selectedMessageIds={selectedMessageIds}
                  setSelectedMessageIds={setSelectedMessageIds}
                  pendingImport={pendingImport}
                  setPendingImport={setPendingImport}
                  importId={importId}
                  abortControllerRef={abortControllerRef}
                  onConfirmImport={handleConfirmImport}
                  onCancelImport={handleCancelImport}
                />
              }
            />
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
