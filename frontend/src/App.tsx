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
//     - GlobalNavBar: fixed 38px height, exposed as a shared CSS variable.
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
//
// Ambient glass background:
//   - Adds a layered, decorative CSS/SVG background behind the app content.
//   - Persists enabled, paused and opacity settings in localStorage.
//   - Keeps the background independent from chat state and API behavior.
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  Box,
  CssBaseline,
  GlobalStyles,
  ThemeProvider,
  createTheme,
} from '@mui/material';
import AnimatedBackground from './components/common/AnimatedBackground';
import ErrorBoundary from './components/common/ErrorBoundary';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import GlobalNavBar from './components/common/GlobalNavBar';
import WakeUpScreen from './components/common/WakeUpScreen';
import ChatPage from './pages/ChatPage';
import { useBackendHealth } from './hooks/useBackendHealth';
import { globalScrollbarStyles } from './styles/scrollbar';
import { loadHistory, saveHistory } from './utils/sessionStorage';
import { loadPromptSettings, savePromptSettings } from './utils/promptStorage';
import {
  DEFAULT_BACKGROUND_ANIMATION_SETTINGS,
  loadBackgroundAnimationSettings,
  saveBackgroundAnimationSettings,
} from './utils/backgroundAnimation';
import type { BackgroundAnimationSettings } from './utils/backgroundAnimation';
import { computePreferenceProfile } from './utils/preferences';
import { DEFAULT_FILTERS, countActiveFilters } from './utils/chatFilters';
import type { ChatFilters } from './utils/chatFilters';
import type { ImportResult } from './utils/importFormats';
import { parseProjectResponse } from './utils/parseProjectPlan';
import { planToMermaid } from './utils/exportFormats';
import { AVAILABLE_MODELS } from './types/chat';
import type { UIMessage } from './types/chat';
import type { PromptSettings } from './utils/promptStorage';
import { GLASS_SURFACE_OPACITY, glassBackdropSx } from './styles/glass';

const PAGE_GRADIENT =
  'linear-gradient(112deg, #4B6789 0%, #073468 55%, #000C19 100%)';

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
      paper: `rgba(39, 69, 107, ${GLASS_SURFACE_OPACITY})`,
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
          backgroundColor: `rgba(26, 54, 83, ${GLASS_SURFACE_OPACITY})`,
          backgroundImage: [
            'linear-gradient(135deg, rgba(255, 255, 255, 0.09) 0%, ',
            'rgba(255, 255, 255, 0.025) 46%, rgba(8, 31, 55, 0.12) 100%)',
          ].join(''),
          backgroundClip: 'padding-box',
          ...glassBackdropSx,
          boxShadow: [
            '0 10px 30px rgba(0, 10, 25, 0.2)',
            'inset 0 0 0 1px rgba(190, 216, 239, 0.24)',
            'inset 0 1px 0 rgba(255, 255, 255, 0.11)',
          ].join(', '),
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: `rgba(24, 52, 80, ${GLASS_SURFACE_OPACITY})`,
          ...glassBackdropSx,
          boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
        },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          backgroundColor: `rgba(14, 39, 64, ${GLASS_SURFACE_OPACITY})`,
          ...glassBackdropSx,
          boxShadow:
            '0 8px 24px rgba(0, 10, 25, 0.28), inset 0 0 0 1px rgba(190, 216, 239, 0.2)',
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          ...glassBackdropSx,
        },
        contained: {
          backgroundImage:
            'linear-gradient(135deg, rgba(255, 255, 255, 0.12), rgba(255, 255, 255, 0.025))',
          boxShadow: [
            'inset 0 0 0 1px rgba(205, 228, 246, 0.2)',
            'inset 0 1px 0 rgba(255, 255, 255, 0.1)',
          ].join(', '),
        },
        outlined: {
          backgroundImage:
            'linear-gradient(135deg, rgba(255, 255, 255, 0.07), rgba(255, 255, 255, 0.015))',
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          ...glassBackdropSx,
          backgroundImage:
            'linear-gradient(135deg, rgba(255, 255, 255, 0.07), rgba(255, 255, 255, 0.015))',
          boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          ...glassBackdropSx,
          backgroundImage:
            'linear-gradient(135deg, rgba(255, 255, 255, 0.06), rgba(255, 255, 255, 0.015))',
          boxShadow: 'inset 0 0 0 1px rgba(190, 216, 239, 0.18)',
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
  const { t } = useLanguage();
  const [messages, setMessages] = useState<UIMessage[]>(() => loadHistory());
  const [isStreaming, setIsStreaming] = useState(false);
  const [promptSettings, setPromptSettings] = useState<PromptSettings>(() =>
    loadPromptSettings(),
  );
  const [backgroundAnimationSettings, setBackgroundAnimationSettings] =
    useState<BackgroundAnimationSettings>(() =>
      loadBackgroundAnimationSettings(),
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

  const handleBackgroundAnimationSettingsChange = useCallback(
    (updates: Partial<BackgroundAnimationSettings>): void => {
      setBackgroundAnimationSettings((currentSettings) => ({
        ...currentSettings,
        ...updates,
      }));
    },
    [],
  );

  const handleResetBackgroundAnimationSettings = useCallback((): void => {
    setBackgroundAnimationSettings({
      ...DEFAULT_BACKGROUND_ANIMATION_SETTINGS,
    });
  }, []);

  useEffect(() => {
    saveBackgroundAnimationSettings(backgroundAnimationSettings);
  }, [backgroundAnimationSettings]);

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
    setSuccessMessage(t('notifications.importedMessages', { count: result.messages.length }));
  }, [t]);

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
        '--global-nav-bar-height': '38px',
        position: 'relative',
        isolation: 'isolate',
        height: '100%',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        background: PAGE_GRADIENT,
      }}
    >
      {backgroundAnimationSettings.enabled ? (
        <AnimatedBackground
          paused={backgroundAnimationSettings.paused}
          opacity={backgroundAnimationSettings.opacity}
        />
      ) : null}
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
          position: 'relative',
          zIndex: 1,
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
                  backgroundAnimationSettings={backgroundAnimationSettings}
                  onBackgroundAnimationSettingsChange={
                    handleBackgroundAnimationSettingsChange
                  }
                  onResetBackgroundAnimationSettings={
                    handleResetBackgroundAnimationSettings
                  }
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

function LocalizedErrorBoundary({ children }: { children: ReactNode }) {
  const { t } = useLanguage();
  return <ErrorBoundary t={t}>{children}</ErrorBoundary>;
}

function App() {
  return (
    <LanguageProvider>
      <ThemeProvider theme={theme}>
      <CssBaseline />
      {globalStyles}
      <LocalizedErrorBoundary>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </LocalizedErrorBoundary>
      </ThemeProvider>
    </LanguageProvider>
  );
}

export default App;
