// Main chat page: message feed, model selector, input, streaming state,
// error surface, session-wide search and expand/collapse controls.
//
// Response dispatch:
//   - "plan"   -> collapsible IdeaCard (summary visible, details on expand)
//   - "answer" -> rendered as a normal assistant Markdown message
//   - unparsed -> rendered as a normal assistant Markdown message
//
// While a message is streaming, it is always rendered as a normal
// ChatMessage (raw text). After streaming completes it is parsed and, if a
// structured response is recognized, replaced with the appropriate card.
//
// Stage 5 (Summary + Detail):
//   - Only the summary bullets of a plan are shown in the collapsed state.
//   - A single button expands/collapses every plan card in the session.
//   - A search box filters messages by keyword across the FULL message
//     content (including text hidden inside collapsed plan cards).
//
// Stage 6 (Local persistence and privacy):
//   - The chat history is persisted to sessionStorage under the key
//     "ai-chat-history" and restored on mount.
//
// Stage 7 (Transparency and prompt customization):
//   - A "System Prompt" button opens a modal for inspecting, editing
//     and templating the system prompt sent with every request.
//
// Stage 8 (Multi-LLM compare mode):
//   - A "Compare" switch turns the single-model input into a pair of
//     model selectors (Model A / Model B).
//   - One user message triggers two PARALLEL requests to POST /api/chat.
//
// Stage 9 (Metrics and quality assessment):
//   - Each assistant response is timed on the client.
//   - Token usage is delivered as a final SSE chunk.
//   - MessageMetricsBar renders latency, tokens, thumbs up / down, and
//     the regenerate trigger.
//   - SessionDashboard renders aggregate stats above the feed.
//
// Adaptive planning (preferences from feedback):
//   - Thumbs up / thumbs down ratings feed a lightweight preference
//     profile. Once it crosses a minimum-signal threshold, a compact
//     directive block is appended to the system prompt of every
//     subsequent request.
//
// Stage 10 (Export to working artifacts):
//   - ExportMenu offers session exports and last-plan exports. All
//     formatting lives in utils/exportFormats.ts; file writing lives in
//     utils/fileExport.ts.
//
// Session import:
//   - ImportMenu exposes JSON (lossless) and MD (lossy) imports. The
//     parsers live in utils/importFormats.ts, the file reading in
//     utils/fileImport.ts. Import always REPLACES the current session.
//
// Stage 11 (UX infrastructure, layout integration):
//   - App shell renders GlobalNavBar above routed content; this page's
//     Container uses height: '100%'.
//
// Selection mode (per-message export):
//   - Two entry points: the header Export button (pre-selects every
//     message) and the per-message export trigger.
//   - In selection mode ChatInput is replaced by a Back / Export pair.
//   - selectionMode / selectedMessageIds are ephemeral.
//
// Filter sidebar (inline flex panel):
//   - The filter sidebar is rendered as an INLINE flex sibling of the
//     feed, inside the same horizontal flex container that holds the
//     page's Container. It is NOT a Drawer overlay: opening it shifts
//     the feed to the right by its own width and leaves the feed fully
//     interactive while open. The header filter icon toggles the
//     panel: clicking it while the panel is open closes it again.
//     Filtering itself is purely visual: hidden turns are removed from
//     visibleRows but never from UIMessage[] or sessionStorage.
//
// History normalization:
//   - Assistant messages are normalized to a clean human-readable form
//     before being sent to the API. Raw JSON is never replayed.
//
// Parse cache:
//   - parseProjectResponse is invoked at most once per (message id,
//     message content) pair.
//
// Single-scroll feed:
//   - The message feed (Paper) is the only vertical scroll container.
//
// Voice dictation:
//   - ChatInput owns the microphone UX; errors go through onError.
//
// Success notifications:
//   - A SuccessSnackbar mirrors the error surface for exports/imports.
//
// Navigation rail (right-hand, DeepSeek-style):
//   - ChatNavRail renders one marker per visible conversation turn
//     (requests plus orphaned answers). The rail is a pure client-side
//     navigation aid; active marker is derived from scroll position.
//
// Regenerate / retry / edit (post-Stage 15):
//   - Regenerate: rendered under every finished assistant response in
//     MessageMetricsBar. Clears the response content and re-streams in
//     place, keeping the message id (and therefore the compare pairing
//     and any expandedIds entry) stable. Disabled when the assistant
//     has no paired user request.
//   - Retry: rendered in the action row of an orphaned user message
//     (a user with no assistant reply). Creates a fresh assistant
//     placeholder after the user and streams into it.
//   - Edit: rendered in the action row of every user message with
//     content. Swaps the bubble for an inline editor; submitting
//     replaces the paired assistant(s) with fresh streaming
//     placeholders. Downstream messages are NOT removed: this project
//     rebuilds context per-request and treats each turn as an
//     independent artifact.
//   - All three actions are disabled while any stream is active.
//
// Turn pairing source of truth:
//   - The regenerate / retry / edit handlers need to know, for a given
//     message, which turn it belongs to and which messages make up that
//     turn. This is derived from the message list and the
//     messageId -> turnId map produced by mapMessagesToTurns, rather
//     than from the raw ConversationTurn objects. This keeps the page
//     independent of the internal shape of ConversationTurn and only
//     relies on two stable facts: the messages array itself, and the
//     message-to-turn mapping.
//
// Retry and the timestamp guard (chatFilters.MAX_TURN_JOIN_GAP_MS):
//   - chatFilters.ts refuses to join a user and an assistant into the
//     same conversation turn unless their timestamps are within
//     MAX_TURN_JOIN_GAP_MS (1000 ms) of each other. That guard is what
//     makes orphaning irreversible in the default flow: a user that
//     lost its reply long ago cannot silently re-adopt a later reply
//     that belongs to a different turn.
//   - Retry on an orphaned user is an EXPLICIT user action to re-pair
//     that user with a fresh reply. To let the resulting pair be
//     recognised as a normal, fully-formed turn (and not as two
//     separate orphaned turns), handleRetryOrphanedUser refreshes the
//     user's timestamp in the same synchronous block that creates the
//     new assistant placeholder. The two messages then sit within a
//     millisecond of each other, well inside the join window.
//   - Edit already refreshes the user's timestamp, so it does not need
//     a similar adjustment.
//
// Scroll-to-bottom button:
//   - A floating action button anchored to the bottom-right area of
//     the viewport. It becomes visible whenever the message feed is
//     scrolled away from its bottom edge (further than
//     useScrolledUp's BOTTOM_THRESHOLD_PX). Clicking it smooth-scrolls
//     the feed back to the bottom.
//
// Copy buttons:
//   - Each user request exposes a "Copy request" action inside its
//     hover action row; it copies the raw message text as plain text.
//   - Each finished assistant response exposes a "Copy as Markdown"
//     action below its content, next to the per-message export trigger.
//     It copies the normalized Markdown rendering of the response
//     (normalizeAssistantContentForHistory), which mirrors what the
//     user sees in the parsed card. Copy success and failure are
//     surfaced through the existing SuccessSnackbar / ErrorSnackbar.
//
// Mermaid viewer (in-UI architecture diagram):
//   - The header exposes a "View diagram" action (AccountTree icon)
//     next to Export. It opens MermaidViewerDialog, which renders the
//     LAST parsed plan of the session as a Mermaid diagram.
//   - The diagram source is produced by planToMermaid() from
//     utils/exportFormats.ts (the same formatter used by the
//     "Last plan as Mermaid diagram" export). No additional schema
//     work is required.
//   - The mermaid library itself is loaded lazily by MermaidDiagram
//     via a dynamic import(), so it lands in its own Vite chunk and
//     never touches the initial page bundle.
//   - The button is disabled when no parseable plan exists in the
//     session (lastPlanMermaidCode === null), matching the gating of
//     the "Last plan as ..." export items.
//
// Auto-scroll policy (post-Stage 15 refinement):
//   - The feed NEVER scrolls on unrelated state changes (rating a
//     message, deleting a message, toggling a plan card, changing the
//     search query, opening a dialog, and so on). It scrolls ONLY in
//     three specific situations:
//       1. On initial mount, and immediately after a session import,
//          the feed jumps to the very bottom so the user sees the
//          latest messages. Both jumps happen before paint (they are
//          driven by a useLayoutEffect), so no flicker of the top of
//          the feed is ever visible.
//       2. While a stream is actively producing output, the feed
//          keeps the USER REQUEST of the streaming turn at the top of
//          the viewport (block: 'start', behavior: 'auto'). This
//          mirrors the navigation-rail behavior: the request stays
//          pinned at the top, and the response grows in place below
//          it.
//       3. The moment a stream finishes, the feed smooth-scrolls to
//          the USER REQUEST of the turn that just finished
//          (block: 'start', behavior: 'smooth'), so the user lands on
//          the same anchor the streaming pass was already targeting.
//   - The target is always the USER REQUEST of the relevant turn, not
//     the streaming message itself and not the bottom of the feed.
//     The request id is resolved through turnInfoByMessage (the same
//     structure the regenerate / retry / edit handlers rely on), so
//     orphaned-answer turns gracefully fall back to the assistant
//     message itself.
//   - Regenerate and edit are deliberately covered by this policy:
//     they start a fresh stream into a specific (often older) message
//     id, and the user should be taken to that request - not yanked
//     to the very bottom of the session.
//   - The effect that drives all of this is a useLayoutEffect so that
//     the mount-time and import-time jumps to the bottom land before
//     the browser paints the first frame of the feed.
//
// MUI v9 notes:
//   - TextField uses slotProps.htmlInput / slotProps.input.
//   - System layout props go through sx.
//   - Switch.onChange is typed as (ChangeEvent<HTMLInputElement>, boolean).
//
// React 19 note:
//   - The global "JSX" namespace is gone; use explicit ReactNode types.
//
// v0.13.0 (quota visibility):
//   - useQuotaStatus() seeds the per-model quota state from
//     GET /api/quota and keeps it fresh through the SSE quota payload
//     emitted by the backend just before [DONE].
//   - A ModelQuotaBadge is rendered next to every model selector
//     (single: one; compare: one per side). Clicking the badge opens a
//     popover listing every model with its remaining count.
//   - When quota state is unavailable (older backend without
//     /api/quota), the badges are simply not rendered; everything else
//     keeps working exactly as before.
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ChangeEvent } from 'react';
import {
  Alert,
  Badge,
  Box,
  Button,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControl,
  FormControlLabel,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import type { SelectChangeEvent } from '@mui/material';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import FilterListIcon from '@mui/icons-material/FilterList';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import SearchIcon from '@mui/icons-material/Search';
import StopCircleOutlinedIcon from '@mui/icons-material/StopCircleOutlined';
import TuneIcon from '@mui/icons-material/Tune';
import UnfoldLessIcon from '@mui/icons-material/UnfoldLess';
import UnfoldMoreIcon from '@mui/icons-material/UnfoldMore';
import ChatInput from '../components/chat/ChatInput';
import ChatNavRail from '../components/chat/ChatNavRail';
import ExportMenu from '../components/chat/ExportMenu';
import FilterSidebar from '../components/chat/FilterSidebar';
import ImportMenu from '../components/chat/ImportMenu';
import {
  ComparePairRow,
  SingleMessageRow,
} from '../components/chat/MessageRows';
import MermaidViewerDialog from '../components/chat/MermaidViewerDialog';
import ModelQuotaBadge from '../components/chat/ModelQuotaBadge';
import type { ModelQuotaEntry } from '../components/chat/ModelQuotaBadge';
import ScrollToBottomButton from '../components/chat/ScrollToBottomButton';
import SessionDashboard from '../components/chat/SessionDashboard';
import type { SessionStats } from '../components/chat/SessionDashboard';
import SystemPromptViewer from '../components/chat/SystemPromptViewer';
import ErrorSnackbar from '../components/common/ErrorSnackbar';
import SuccessSnackbar from '../components/common/SuccessSnackbar';
import { useScrolledUp } from '../hooks/useScrolledUp';
import { useScrollSpy } from '../hooks/useScrollSpy';
import { useQuotaStatus } from '../hooks/useQuotaStatus';
import { streamChat } from '../services/api';
import type { QuotaPayload } from '../services/api';
import { AVAILABLE_MODELS } from '../types/chat';
import type {
  ChatApiMessage,
  MessageFeedback,
  MessageMetrics,
  ProjectResponse,
  TokenUsage,
  UIMessage,
} from '../types/chat';
import { anchorDomId, buildNavAnchors } from '../utils/chatNavigation';
import { copyToClipboard } from '../utils/clipboard';
import { planToMermaid } from '../utils/exportFormats';
import { parseProjectResponse } from '../utils/parseProjectPlan';
import {
  clearHistory,
  loadHistory,
  saveHistory,
} from '../utils/sessionStorage';
import {
  loadPromptSettings,
  savePromptSettings,
} from '../utils/promptStorage';
import type { PromptSettings } from '../utils/promptStorage';
import {
  computePreferenceProfile,
  formatPreferenceBlock,
} from '../utils/preferences';
import {
  DEFAULT_FILTERS,
  computeConversationTurns,
  computeVisibleTurnIds,
  countActiveFilters,
  isFiltersActive,
  mapMessagesToTurns,
} from '../utils/chatFilters';
import type {
  ChatFilters,
  ParsedMessageKind,
} from '../utils/chatFilters';
import type { ImportResult } from '../utils/importFormats';
import {
  DEFAULT_COMPARE_MODEL_A,
  DEFAULT_COMPARE_MODEL_B,
  buildConversation,
  generateId,
  getModelLabel,
  groupIntoRows,
  normalizeAssistantContentForHistory,
} from './chatPageHelpers';
import type { RenderedMessage, RenderRow } from './chatPageHelpers';

// Per-turn pairing info used by the regenerate / retry / edit handlers
// and by the auto-scroll effect. Each message id (both user and
// assistant) maps to the turn it belongs to, exposing the turn's user
// id (or null when the turn is an orphaned answer) and the list of
// assistant ids in that turn (in feed order).
//
// The map is built from the messages array and the messageId -> turnId
// map, NOT from the raw ConversationTurn objects. This keeps the page
// independent of the internal shape of ConversationTurn from
// chatFilters.ts: only two stable contracts are relied upon, namely the
// messages array and the message-to-turn mapping.
interface TurnInfo {
  userId: string | null;
  assistantIds: string[];
}

function ChatPage() {
  const [messages, setMessages] = useState<UIMessage[]>(() => loadHistory());
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  // Success notification. Feeds SuccessSnackbar. Two producers:
  //   - handleExported: set after saveTextFile resolves with a name.
  //   - applyImportedSession: set with the count of restored messages.
  const [successMessage, setSuccessMessage] = useState('');
  const [selectedModel, setSelectedModel] = useState<string>(
    AVAILABLE_MODELS[0].value,
  );
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [isClearDialogOpen, setIsClearDialogOpen] = useState(false);
  const [promptSettings, setPromptSettings] = useState<PromptSettings>(() =>
    loadPromptSettings(),
  );
  const [isPromptDialogOpen, setIsPromptDialogOpen] = useState(false);
  // Mermaid viewer dialog (session-level, shows the LAST parsed plan).
  const [isMermaidDialogOpen, setIsMermaidDialogOpen] = useState(false);
  // Stage 8: compare mode state.
  const [compareMode, setCompareMode] = useState(false);
  const [compareModelA, setCompareModelA] = useState<string>(
    DEFAULT_COMPARE_MODEL_A,
  );
  const [compareModelB, setCompareModelB] = useState<string>(
    DEFAULT_COMPARE_MODEL_B,
  );
  // Per-pair diff mode. Keys are comparePairId values.
  const [diffModePairs, setDiffModePairs] = useState<Set<string>>(new Set());
  // Selection mode (per-message export).
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedMessageIds, setSelectedMessageIds] = useState<Set<string>>(
    new Set(),
  );
  // Filter sidebar state. The sidebar is an inline flex panel, so
  // opening it shifts the feed horizontally instead of overlaying it.
  // The header icon toggles it: clicking the icon while the panel is
  // open closes it again.
  const [filters, setFilters] = useState<ChatFilters>(() => ({
    ...DEFAULT_FILTERS,
  }));
  const [isFilterSidebarOpen, setIsFilterSidebarOpen] = useState(false);
  // Import staging.
  const [pendingImport, setPendingImport] = useState<ImportResult | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // v0.13.0: per-model quota state. The hook seeds itself from
  // GET /api/quota on mount and is refreshed in-place by the SSE quota
  // payload emitted just before [DONE].
  const { quota, applyStreamQuota } = useQuotaStatus();

  // Holds the AbortController for the currently running stream.
  const abortControllerRef = useRef<AbortController | null>(null);

  // Per-message parse cache.
  const parseCacheRef = useRef<
    Map<string, { content: string; parsed: ProjectResponse | null }>
  >(new Map());

  // Tracks which message ids were in the isStreaming state in the
  // PREVIOUS render. Used by the auto-scroll effect below to detect the
  // exact moment a stream finishes (transition true -> false) so the
  // feed only re-scrolls when it actually has to. This ref never feeds
  // into rendering and is never persisted.
  const prevStreamingIdsRef = useRef<Set<string>>(new Set());

  // One-shot "jump to the bottom" signal. Initialized to true so the
  // auto-scroll effect scrolls to the very bottom on the FIRST render
  // after mount (the initial sessionStorage restore). Set to true again
  // by applyImportedSession so the same jump runs after a session
  // import. The auto-scroll effect resets the flag to false once it has
  // honored it. This is what gives the feed a stable, flicker-free
  // "always start at the bottom" behavior on reload and on import
  // without interfering with the streaming-only scroll policy.
  const pendingScrollToBottomRef = useRef(true);

  // Tracks whether the feed is scrolled away from its bottom edge.
  // Drives the visibility of the floating scroll-to-bottom button.
  const isScrolledUp = useScrolledUp(scrollContainerRef);

  // Persist the chat history to sessionStorage on every settled change.
  // Persistence is skipped while a response is streaming.
  useEffect(() => {
    if (!isStreaming) {
      saveHistory(messages);
    }
  }, [messages, isStreaming]);

  const handleModelChange = useCallback(
    (event: SelectChangeEvent<string>): void => {
      setSelectedModel(event.target.value);
    },
    [],
  );

  const handleOpenClearDialog = useCallback((): void => {
    setIsClearDialogOpen(true);
  }, []);

  const handleCloseClearDialog = useCallback((): void => {
    setIsClearDialogOpen(false);
  }, []);

  const handleConfirmClear = useCallback((): void => {
    setMessages([]);
    setExpandedIds(new Set());
    setSearchQuery('');
    setDiffModePairs(new Set());
    setSelectionMode(false);
    setSelectedMessageIds(new Set());
    setFilters({ ...DEFAULT_FILTERS });
    setIsFilterSidebarOpen(false);
    clearHistory();
    setIsClearDialogOpen(false);
  }, []);

  const handleOpenPromptDialog = useCallback((): void => {
    setIsPromptDialogOpen(true);
  }, []);

  const handleClosePromptDialog = useCallback((): void => {
    setIsPromptDialogOpen(false);
  }, []);

  const handleApplyPrompt = useCallback(
    (prompt: string, templateId: string): void => {
      const nextSettings: PromptSettings = { prompt, templateId };
      setPromptSettings(nextSettings);
      savePromptSettings(nextSettings);
    },
    [],
  );

  // --- Mermaid viewer handlers ------------------------------------------

  const handleOpenMermaidDialog = useCallback((): void => {
    setIsMermaidDialogOpen(true);
  }, []);

  const handleCloseMermaidDialog = useCallback((): void => {
    setIsMermaidDialogOpen(false);
  }, []);

  // --- End Mermaid viewer handlers --------------------------------------

  const systemPrompt = promptSettings.prompt;

  // Adaptive planning: derive the preference profile from the current
  // messages and, if it is ready, format it as a short directive block.
  const preferenceProfile = useMemo(
    () => computePreferenceProfile(messages),
    [messages],
  );

  const preferenceBlock = useMemo(
    () => formatPreferenceBlock(preferenceProfile),
    [preferenceProfile],
  );

  // v0.13.0: flattened list of quota entries for the badge popover.
  // Built from the current quota state; returns an empty array when the
  // quota has not been loaded (older backend or transient fetch error).
  const allQuotaEntries = useMemo<ModelQuotaEntry[]>(() => {
    if (!quota) {
      return [];
    }
    return Object.entries(quota.limits).map(([model, limit]) => ({
      model,
      label: getModelLabel(model),
      remaining: quota.remaining[model] ?? limit.perIpMax,
      limit,
    }));
  }, [quota]);

  // --- Filter sidebar handlers ------------------------------------------

  // The header filter icon toggles the inline panel: clicking it while
  // the panel is open closes it again. The Close button inside the
  // panel uses handleCloseFilters and always closes.
  const handleToggleFilters = useCallback((): void => {
    setIsFilterSidebarOpen((prev) => !prev);
  }, []);

  const handleCloseFilters = useCallback((): void => {
    setIsFilterSidebarOpen(false);
  }, []);

  const handleFiltersChange = useCallback((next: ChatFilters): void => {
    setFilters(next);
  }, []);

  // --- End filter sidebar handlers --------------------------------------

  // Aborts the currently running stream (if any).
  const handleStop = useCallback((): void => {
    abortControllerRef.current?.abort();
  }, []);

  // Removes a single message from the feed.
  const handleDeleteMessage = useCallback((id: string): void => {
    setMessages((prev) => prev.filter((m) => m.id !== id));
    setExpandedIds((prev) => {
      if (!prev.has(id)) {
        return prev;
      }
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  // Smooth-scrolls the feed to its bottom edge. Used by the floating
  // scroll-to-bottom button. The scroll container is the only vertical
  // scroll owner of the page.
  const handleScrollToBottom = useCallback((): void => {
    const container = scrollContainerRef.current;
    if (!container) {
      return;
    }
    container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
  }, []);

  // Copies a single message to the system clipboard.
  //   - user request -> raw content as plain text
  //   - assistant    -> normalized Markdown rendering
  //     (normalizeAssistantContentForHistory: plan -> compact Markdown,
  //     answer -> parsed.text, unparsed -> raw content)
  // Success and failure are surfaced through the existing snackbars.
  const handleCopyMessage = useCallback(
    async (id: string): Promise<void> => {
      const message = messages.find((m) => m.id === id);
      if (!message) {
        return;
      }
      const text =
        message.role === 'user'
          ? message.content
          : normalizeAssistantContentForHistory(message.content);
      const ok = await copyToClipboard(text);
      if (ok) {
        setSuccessMessage('Copied to clipboard.');
      } else {
        setErrorMessage('Failed to copy to clipboard.');
      }
    },
    [messages],
  );

  // Per-pair diff mode toggle.
  const handleToggleDiffMode = useCallback((pairId: string): void => {
    if (!pairId) {
      return;
    }
    setDiffModePairs((prev) => {
      const next = new Set(prev);
      if (next.has(pairId)) {
        next.delete(pairId);
      } else {
        next.add(pairId);
      }
      return next;
    });
  }, []);

  // Feedback handler: attaches or clears the per-message rating.
  const handleMessageFeedback = useCallback(
    (id: string, feedback: MessageFeedback | undefined): void => {
      setMessages((prev) =>
        prev.map((m) => (m.id === id ? { ...m, feedback } : m)),
      );
    },
    [],
  );

  // --- Selection mode handlers ------------------------------------------

  const handleEnterSelectionMode = useCallback(
    (preSelectedIds: string[]): void => {
      setSelectedMessageIds(new Set(preSelectedIds));
      setSelectionMode(true);
    },
    [],
  );

  const handleExitSelectionMode = useCallback((): void => {
    setSelectionMode(false);
    setSelectedMessageIds(new Set());
  }, []);

  const handleToggleSelected = useCallback((id: string): void => {
    setSelectedMessageIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const handleMainExportClick = useCallback((): void => {
    handleEnterSelectionMode(messages.map((m) => m.id));
  }, [messages, handleEnterSelectionMode]);

  const handleStartSelectionExport = useCallback(
    (id: string): void => {
      handleEnterSelectionMode([id]);
    },
    [handleEnterSelectionMode],
  );

  const selectedMessages = useMemo(
    () => messages.filter((m) => selectedMessageIds.has(m.id)),
    [messages, selectedMessageIds],
  );

  // --- End selection mode handlers --------------------------------------

  // --- Export success handler -------------------------------------------

  const handleExported = useCallback((filename: string): void => {
    setSuccessMessage(`Saved as "${filename}".`);
  }, []);

  // --- End export success handler ---------------------------------------

  // --- Import handlers --------------------------------------------------

  const applyImportedSession = useCallback((result: ImportResult): void => {
    // Mark the next commit as a "jump to the bottom" pass. The
    // auto-scroll effect will honor this flag before applying its
    // streaming heuristic, so the user always lands at the very bottom
    // of the freshly imported feed. The flag is set BEFORE setMessages
    // so the effect sees it on the same commit that carries the new
    // message array.
    pendingScrollToBottomRef.current = true;
    setMessages(result.messages);
    setExpandedIds(new Set());
    setSearchQuery('');
    setDiffModePairs(new Set());
    setSelectionMode(false);
    setSelectedMessageIds(new Set());
    setFilters({ ...DEFAULT_FILTERS });
    setIsFilterSidebarOpen(false);
    const restoredModel = result.messages.find(
      (m) => m.role === 'assistant' && m.modelId,
    )?.modelId;
    if (restoredModel) {
      setSelectedModel(restoredModel);
    }
    const importedCount = result.messages.length;
    setSuccessMessage(
      `Imported ${importedCount} message${importedCount === 1 ? '' : 's'}.`,
    );
  }, []);

  const handleImport = useCallback(
    (result: ImportResult): void => {
      if (messages.length === 0) {
        applyImportedSession(result);
        return;
      }
      setPendingImport(result);
    },
    [messages.length, applyImportedSession],
  );

  const handleConfirmImport = useCallback((): void => {
    if (!pendingImport) {
      return;
    }
    applyImportedSession(pendingImport);
    setPendingImport(null);
  }, [pendingImport, applyImportedSession]);

  const handleCancelImport = useCallback((): void => {
    setPendingImport(null);
  }, []);

  // --- End import handlers ----------------------------------------------

  // --- Streaming helper -------------------------------------------------
  //
  // Streams a completion into the message with the given id. Handles
  // latency measurement, usage extraction, error surfacing, the metrics
  // write-back, the isStreaming flag, and the cleanup of empty
  // placeholders. It does NOT manage abortControllerRef or the global
  // isStreaming flag: callers do that, because compare mode runs two
  // streams in parallel under a single controller.
  //
  // This helper is the single point where streamChat() is invoked. All
  // three send-like flows (handleSend, handleRegenerate,
  // handleRetryOrphanedUser) and the edit flow (handleEditMessage) route
  // through it.
  //
  // v0.13.0: the quota callback from the stream folds the post-consume
  // remaining count for the model into the quota state without a
  // round-trip to /api/quota.
  const runStreamToMessage = useCallback(
    async (
      targetId: string,
      conversation: ChatApiMessage[],
      model: string,
      signal: AbortSignal,
    ): Promise<void> => {
      const startTime = performance.now();
      const usageHolder: { usage: TokenUsage | undefined } = {
        usage: undefined,
      };

      try {
        await streamChat({
          messages: conversation,
          model,
          signal,
          onChunk: (chunk) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === targetId
                  ? { ...m, content: m.content + chunk }
                  : m,
              ),
            );
          },
          onUsage: (usage) => {
            usageHolder.usage = usage;
          },
          onQuota: (payload: QuotaPayload) => {
            applyStreamQuota(payload);
          },
          onError: (message) => {
            setErrorMessage(message);
          },
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unexpected error';
        setErrorMessage(message);
      } finally {
        const latencyMs = Math.round(performance.now() - startTime);
        const usage = usageHolder.usage;
        const metrics: MessageMetrics | undefined = usage
          ? {
              latencyMs,
              promptTokens: usage.promptTokens,
              completionTokens: usage.completionTokens,
              totalTokens: usage.totalTokens,
            }
          : undefined;
        setMessages((prev) => {
          const updated = prev.map((m) =>
            m.id === targetId
              ? { ...m, isStreaming: false, metrics }
              : m,
          );
          return updated.filter(
            (m) => !(m.id === targetId && m.content.length === 0),
          );
        });
      }
    },
    [applyStreamQuota],
  );

  // --- End streaming helper ---------------------------------------------

  const handleSend = useCallback(
    async (text: string): Promise<void> => {
      // A new send starts a new turn. Reset the filters and close the
      // sidebar so a stale filter can never hide the streaming reply.
      setFilters({ ...DEFAULT_FILTERS });
      setIsFilterSidebarOpen(false);

      const userMessage: UIMessage = {
        id: generateId(),
        role: 'user',
        content: text,
        timestamp: Date.now(),
      };

      if (compareMode) {
        const pairId = generateId();
        const modelA = compareModelA;
        const modelB = compareModelB;

        const placeholderA: UIMessage = {
          id: generateId(),
          role: 'assistant',
          content: '',
          isStreaming: true,
          timestamp: Date.now(),
          modelId: modelA,
          comparePairId: pairId,
        };
        const placeholderB: UIMessage = {
          id: generateId(),
          role: 'assistant',
          content: '',
          isStreaming: true,
          timestamp: Date.now(),
          modelId: modelB,
          comparePairId: pairId,
        };

        const conversationA = buildConversation(
          messages,
          systemPrompt,
          text,
          modelA,
          preferenceBlock,
        );
        const conversationB = buildConversation(
          messages,
          systemPrompt,
          text,
          modelB,
          preferenceBlock,
        );

        setMessages((prev) => [
          ...prev,
          userMessage,
          placeholderA,
          placeholderB,
        ]);
        setIsStreaming(true);

        const controller = new AbortController();
        abortControllerRef.current = controller;

        try {
          await Promise.all([
            runStreamToMessage(
              placeholderA.id,
              conversationA,
              modelA,
              controller.signal,
            ),
            runStreamToMessage(
              placeholderB.id,
              conversationB,
              modelB,
              controller.signal,
            ),
          ]);
        } finally {
          abortControllerRef.current = null;
          setIsStreaming(false);
        }
        return;
      }

      // Single mode.
      const assistantId = generateId();
      const assistantPlaceholder: UIMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        isStreaming: true,
        timestamp: Date.now(),
        modelId: selectedModel,
      };

      const conversationForApi = buildConversation(
        messages,
        systemPrompt,
        text,
        null,
        preferenceBlock,
      );

      setMessages((prev) => [...prev, userMessage, assistantPlaceholder]);
      setIsStreaming(true);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        await runStreamToMessage(
          assistantId,
          conversationForApi,
          selectedModel,
          controller.signal,
        );
      } finally {
        abortControllerRef.current = null;
        setIsStreaming(false);
      }
    },
    [
      messages,
      selectedModel,
      systemPrompt,
      compareMode,
      compareModelA,
      compareModelB,
      preferenceBlock,
      runStreamToMessage,
    ],
  );

  const renderedMessages = useMemo<RenderedMessage[]>(() => {
    const cache = parseCacheRef.current;

    const liveIds = new Set(messages.map((m) => m.id));
    for (const id of Array.from(cache.keys())) {
      if (!liveIds.has(id)) {
        cache.delete(id);
      }
    }

    return messages.map((message) => {
      if (message.role !== 'assistant' || message.isStreaming) {
        return { message, parsed: null };
      }

      const cached = cache.get(message.id);
      if (cached && cached.content === message.content) {
        return { message, parsed: cached.parsed };
      }

      const parsed = parseProjectResponse(message.content);
      cache.set(message.id, { content: message.content, parsed });
      return { message, parsed };
    });
  }, [messages]);

  const renderedRows = useMemo<RenderRow[]>(
    () => groupIntoRows(renderedMessages),
    [renderedMessages],
  );

  const planIds = useMemo(
    () =>
      renderedMessages
        .filter((entry) => entry.parsed?.kind === 'plan')
        .map((entry) => entry.message.id),
    [renderedMessages],
  );

  // Mermaid source for the LAST parsed plan in the session, or null
  // when no plan has been produced yet. Walks renderedMessages from the
  // end so it reuses the parse cache rather than re-parsing the raw
  // message list. This is the same traversal pattern used for
  // planIds above.
  const lastPlanMermaidCode = useMemo<string | null>(() => {
    for (let i = renderedMessages.length - 1; i >= 0; i -= 1) {
      const entry = renderedMessages[i];
      if (entry.parsed?.kind === 'plan') {
        return planToMermaid(entry.parsed);
      }
    }
    return null;
  }, [renderedMessages]);

  const allPlansExpanded =
    planIds.length > 0 && planIds.every((id) => expandedIds.has(id));

  const handleToggleCard = useCallback((id: string): void => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const handleToggleAll = useCallback((): void => {
    setExpandedIds((prev) => {
      if (planIds.length === 0) {
        return prev;
      }
      const everyExpanded = planIds.every((id) => prev.has(id));
      return everyExpanded ? new Set() : new Set(planIds);
    });
  }, [planIds]);

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const isSearching = trimmedQuery.length > 0;

  // --- Filtering pipeline -----------------------------------------------
  //
  // The sidebar filters are applied to conversation turns, not to
  // individual messages.
  //
  // The parsed kind for each assistant message is sourced from the
  // renderedMessages parse cache above, so the turn builder never has
  // to parse raw assistant content itself. This keeps the single-parse
  // guarantee of the page intact even when the kind filter is in use.
  const conversationTurns = useMemo(
    () => {
      const parsedKinds = new Map<string, ParsedMessageKind>();
      for (const entry of renderedMessages) {
        parsedKinds.set(entry.message.id, entry.parsed?.kind ?? null);
      }
      return computeConversationTurns(messages, parsedKinds);
    },
    [messages, renderedMessages],
  );

  const messageToTurnMap = useMemo(
    () => mapMessagesToTurns(conversationTurns),
    [conversationTurns],
  );

  // Per-message turn info. Used by the regenerate / retry / edit
  // handlers, by computeHasPair below, and by the auto-scroll effect.
  //
  // The map is built directly from the messages array plus the
  // messageId -> turnId map, rather than from the raw ConversationTurn
  // objects. This is deliberate: it makes the page independent of the
  // internal shape of ConversationTurn and only depends on two stable
  // contracts:
  //   1. The messages array (each entry has id / role).
  //   2. The messageId -> turnId map from mapMessagesToTurns.
  //
  // This is also what fixes the previous runtime crash
  // ("turn.assistantIds is not iterable"): the old implementation
  // assumed that every ConversationTurn exposes an iterable
  // assistantIds field, which turned out not to be the case.
  const turnInfoByMessage = useMemo<Map<string, TurnInfo>>(() => {
    const map = new Map<string, TurnInfo>();

    // Step 1: group message ids by turn id, remembering which message
    // is the user request and which ones are assistant replies.
    const turnGroups = new Map<
      string,
      { userId: string | null; assistantIds: string[] }
    >();

    for (const message of messages) {
      const turnId = messageToTurnMap.get(message.id);
      if (!turnId) {
        // A message that did not get assigned to a turn (should not
        // happen in practice). Skip it rather than emit a broken entry.
        continue;
      }

      let group = turnGroups.get(turnId);
      if (!group) {
        group = { userId: null, assistantIds: [] };
        turnGroups.set(turnId, group);
      }

      if (message.role === 'user') {
        // First user message wins if several somehow land in the same
        // turn. With a well-formed turn structure this never happens.
        if (group.userId === null) {
          group.userId = message.id;
        }
      } else if (message.role === 'assistant') {
        group.assistantIds.push(message.id);
      }
    }

    // Step 2: flatten into the messageId -> TurnInfo map. Every message
    // in a turn (user and assistant) maps to the SAME TurnInfo object,
    // so consumers can compare pairing info by reference if needed.
    for (const group of turnGroups.values()) {
      const info: TurnInfo = {
        userId: group.userId,
        assistantIds: group.assistantIds,
      };
      if (group.userId) {
        map.set(group.userId, info);
      }
      for (const aId of group.assistantIds) {
        map.set(aId, info);
      }
    }

    return map;
  }, [messages, messageToTurnMap]);

  // Whether a message has a paired counterpart in its turn:
  //   - for an assistant: a user request exists in the same turn
  //   - for a user: at least one assistant reply exists in the same turn
  // Returns false for messages that could not be assigned to a turn
  // (defensive; does not happen in practice).
  const computeHasPair = useCallback(
    (msg: UIMessage): boolean => {
      const info = turnInfoByMessage.get(msg.id);
      if (!info) {
        return false;
      }
      if (msg.role === 'user') {
        return info.assistantIds.length > 0;
      }
      return info.userId !== null;
    },
    [turnInfoByMessage],
  );

  // --- Auto-scroll effect ------------------------------------------------
  //
  // The feed must scroll ONLY in three specific situations:
  //
  //   1. On initial mount, and immediately after a session import, the
  //      feed jumps to the very bottom so the user sees the latest
  //      messages. This is driven by pendingScrollToBottomRef, which
  //      starts as true (mount) and is set back to true by
  //      applyImportedSession (import).
  //
  //   2. While a stream is actively producing output, the feed brings
  //      the USER REQUEST of the streaming turn to the top of the
  //      viewport (block: 'start', behavior: 'auto'). This mirrors the
  //      navigation-rail behavior and keeps the request pinned at the
  //      top while the response grows in place below it.
  //
  //   3. The moment a stream finishes, the feed smooth-scrolls to the
  //      USER REQUEST of the turn that just finished
  //      (block: 'start', behavior: 'smooth').
  //
  // Any other message mutation (rating a message, deleting a message,
  // toggling a plan card, opening a dialog, changing the search query,
  // ...) leaves the scroll position untouched. That is what removes
  // the spurious "jump to the bottom" the feed used to perform on
  // every feedback / delete / edit / regenerate change.
  //
  // The effect is a useLayoutEffect so both the mount-time jump and the
  // import-time jump land BEFORE the browser paints, eliminating any
  // one-frame flash of the top of the feed.
  //
  // The target of cases 2 and 3 is resolved through turnInfoByMessage
  // (the same structure the regenerate / retry / edit handlers rely
  // on), so orphaned-answer turns gracefully fall back to the assistant
  // message itself. For compare pairs both sides share a single DOM
  // row anchored to the left assistant, and the user request is its
  // own single row, so the request anchor is unambiguous.
  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) {
      return;
    }

    const currentStreamingIds = new Set<string>();
    for (const message of messages) {
      if (message.isStreaming) {
        currentStreamingIds.add(message.id);
      }
    }

    const prevStreamingIds = prevStreamingIdsRef.current;
    prevStreamingIdsRef.current = currentStreamingIds;

    // Priority 1: pending scroll-to-bottom (initial mount or import).
    // Honor the flag before classifying the update, then clear it so
    // the next pass falls through to the streaming heuristic.
    if (pendingScrollToBottomRef.current) {
      pendingScrollToBottomRef.current = false;
      container.scrollTop = container.scrollHeight;
      return;
    }

    // Resolves a message id to the DOM anchor of the row that should be
    // scrolled into view. For a compare pair the anchor lives on the
    // first message of the pair (the row id in MessageRows is
    // anchorDomId(left.message.id)), so we collapse to the first
    // message with the same comparePairId.
    const resolveAnchorId = (messageId: string): string | null => {
      const message = messages.find((m) => m.id === messageId);
      if (!message) {
        return null;
      }
      if (message.comparePairId) {
        const firstInPair = messages.find(
          (m) => m.comparePairId === message.comparePairId,
        );
        return firstInPair ? firstInPair.id : message.id;
      }
      return message.id;
    };

    // Resolves a message id to the id of the user request of its turn,
    // falling back to the message itself when the turn is an orphaned
    // answer (no user in the turn).
    const resolveRequestId = (messageId: string): string => {
      const info = turnInfoByMessage.get(messageId);
      return info?.userId ?? messageId;
    };

    // Case 1: a stream is currently in progress. Pin the user request
    // of the streaming turn at the top of the viewport.
    if (currentStreamingIds.size > 0) {
      const firstStreamingId = Array.from(currentStreamingIds)[0];
      if (firstStreamingId) {
        const requestId = resolveRequestId(firstStreamingId);
        const anchorId = resolveAnchorId(requestId);
        if (anchorId) {
          const element = document.getElementById(anchorDomId(anchorId));
          if (element) {
            element.scrollIntoView({ behavior: 'auto', block: 'start' });
          }
        }
      }
      return;
    }

    // Case 2: a stream just finished in this render.
    const justFinishedIds: string[] = [];
    for (const id of prevStreamingIds) {
      if (!currentStreamingIds.has(id) && messages.some((m) => m.id === id)) {
        justFinishedIds.push(id);
      }
    }

    if (justFinishedIds.length === 0) {
      // Case 3: no streaming and nothing finished. Do not scroll.
      return;
    }

    const firstFinishedId = justFinishedIds[0];
    if (!firstFinishedId) {
      return;
    }
    const requestId = resolveRequestId(firstFinishedId);
    const anchorId = resolveAnchorId(requestId);
    if (!anchorId) {
      return;
    }
    const element = document.getElementById(anchorDomId(anchorId));
    if (!element) {
      return;
    }
    element.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [messages, turnInfoByMessage]);

  // --- End auto-scroll effect --------------------------------------------

  const filtersActive = isFiltersActive(filters);
  const activeFilterCount = countActiveFilters(filters);

  const visibleTurnIds = useMemo<Set<string> | null>(() => {
    if (!filtersActive) {
      return null;
    }
    return computeVisibleTurnIds(conversationTurns, filters);
  }, [conversationTurns, filters, filtersActive]);

  const visibleMessageIds = useMemo<Set<string> | null>(() => {
    if (!visibleTurnIds) {
      return null;
    }
    const ids = new Set<string>();
    for (const [messageId, turnId] of messageToTurnMap) {
      if (visibleTurnIds.has(turnId)) {
        ids.add(messageId);
      }
    }
    return ids;
  }, [messageToTurnMap, visibleTurnIds]);

  // Model ids that actually appear in the current session; used to
  // populate the model checkbox list in the sidebar.
  const usedModels = useMemo<string[]>(() => {
    const set = new Set<string>();
    for (const message of messages) {
      if (message.role === 'assistant' && message.modelId) {
        set.add(message.modelId);
      }
    }
    return Array.from(set);
  }, [messages]);

  // Raw per-turn numeric series used by the two range filter sliders.
  // Both arrays include only turns that actually carry the relevant
  // metric, so the histogram reflects the real distribution instead of
  // being flattened by a pile of zeroes.
  const tokenValues = useMemo<number[]>(() => {
    const values: number[] = [];
    for (const turn of conversationTurns) {
      if (turn.totalTokens > 0) {
        values.push(turn.totalTokens);
      }
    }
    return values;
  }, [conversationTurns]);

  const latencyValues = useMemo<number[]>(() => {
    const values: number[] = [];
    for (const turn of conversationTurns) {
      if (turn.maxLatencyMs !== null && turn.maxLatencyMs > 0) {
        values.push(turn.maxLatencyMs);
      }
    }
    return values;
  }, [conversationTurns]);

  const filterResultCount =
    visibleTurnIds !== null
      ? visibleTurnIds.size
      : conversationTurns.length;

  const visibleRows = useMemo(() => {
    let rows = renderedRows;
    if (visibleMessageIds !== null) {
      rows = rows.filter((row) =>
        row.sides.every((side) => visibleMessageIds.has(side.message.id)),
      );
    }
    if (trimmedQuery) {
      rows = rows.filter((row) =>
        row.sides.some(({ message }) =>
          message.content.toLowerCase().includes(trimmedQuery),
        ),
      );
    }
    return rows;
  }, [renderedRows, trimmedQuery, visibleMessageIds]);

  // --- End filtering pipeline -------------------------------------------

  // --- Regenerate / retry / edit ----------------------------------------
  //
  // Regenerate: clears an assistant response and streams a fresh one
  // into the SAME message id. The paired user request is taken from the
  // turn structure. The assistant's own model is reused so that in a
  // compare pair only that side is retried with its original model.
  const handleRegenerate = useCallback(
    async (assistantId: string): Promise<void> => {
      const target = messages.find((m) => m.id === assistantId);
      if (!target || target.role !== 'assistant' || target.isStreaming) {
        return;
      }

      const info = turnInfoByMessage.get(assistantId);
      if (!info || info.userId === null) {
        // Orphaned assistant: the button is disabled upstream; this is
        // a defensive guard.
        return;
      }

      const userIdx = messages.findIndex((m) => m.id === info.userId);
      if (userIdx < 0) {
        return;
      }
      const userMsg = messages[userIdx];

      const history = messages.slice(0, userIdx);
      const model = target.modelId ?? selectedModel;
      const conversation = buildConversation(
        history,
        systemPrompt,
        userMsg.content,
        target.modelId ?? null,
        preferenceBlock,
      );

      // Clear the response in place and start a fresh stream.
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: '',
                isStreaming: true,
                metrics: undefined,
                feedback: undefined,
              }
            : m,
        ),
      );
      setIsStreaming(true);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        await runStreamToMessage(
          assistantId,
          conversation,
          model,
          controller.signal,
        );
      } finally {
        abortControllerRef.current = null;
        setIsStreaming(false);
      }
    },
    [
      messages,
      turnInfoByMessage,
      systemPrompt,
      selectedModel,
      preferenceBlock,
      runStreamToMessage,
    ],
  );

  // Retry (orphaned user): creates a fresh assistant placeholder right
  // after the user and streams into it. Always single mode with the
  // currently selected model; compare mode fan-out is reserved for
  // handleSend.
  //
  // Timestamp refresh: the conversation-turn builder in chatFilters.ts
  // refuses to join a user and an assistant into the same turn unless
  // their timestamps are within MAX_TURN_JOIN_GAP_MS (1000 ms) of each
  // other. An orphaned user, by definition, lost its reply long ago,
  // so its stored timestamp is stale. We refresh it in the same
  // synchronous block that creates the assistant placeholder, so the
  // new pair is recognised as a fully-formed turn (not as two separate
  // orphaned turns). The message id is preserved, so every id-based
  // piece of state (expandedIds, selectedMessageIds, navigation
  // anchors) continues to work unchanged.
  const handleRetryOrphanedUser = useCallback(
    async (userId: string): Promise<void> => {
      const userIdx = messages.findIndex((m) => m.id === userId);
      if (userIdx < 0) {
        return;
      }
      const userMsg = messages[userIdx];
      if (userMsg.role !== 'user') {
        return;
      }

      const history = messages.slice(0, userIdx);

      const refreshedTimestamp = Date.now();
      const refreshedUser: UIMessage = {
        ...userMsg,
        timestamp: refreshedTimestamp,
      };

      const placeholder: UIMessage = {
        id: generateId(),
        role: 'assistant',
        content: '',
        isStreaming: true,
        // Placed one millisecond after the refreshed user timestamp so
        // the pair is ordered consistently even if the system clock
        // resolution is coarse. Well within the join window.
        timestamp: refreshedTimestamp + 1,
        modelId: selectedModel,
      };

      setMessages((prev) => {
        const idx = prev.findIndex((m) => m.id === userId);
        if (idx < 0) {
          return prev;
        }
        return [
          ...prev.slice(0, idx),
          refreshedUser,
          placeholder,
          ...prev.slice(idx + 1),
        ];
      });
      setIsStreaming(true);

      const conversation = buildConversation(
        history,
        systemPrompt,
        userMsg.content,
        null,
        preferenceBlock,
      );

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        await runStreamToMessage(
          placeholder.id,
          conversation,
          selectedModel,
          controller.signal,
        );
      } finally {
        abortControllerRef.current = null;
        setIsStreaming(false);
      }
    },
    [messages, systemPrompt, selectedModel, preferenceBlock, runStreamToMessage],
  );

  // Edit (user): replaces the user content, removes the paired
  // assistant(s), and streams fresh responses into new placeholders.
  // The historical mode is derived from the turn structure, not from the
  // current compareMode toggle: if the old turn had two assistants, we
  // stream two new ones (using the historical model ids in order); if it
  // had one, we stream one. Downstream messages are preserved (scoped
  // edit).
  //
  // The updated user already receives a fresh timestamp, so the new
  // placeholders join it automatically inside the join window; no extra
  // timestamp handling is required here.
  const handleEditMessage = useCallback(
    async (userId: string, newText: string): Promise<void> => {
      const userIdx = messages.findIndex((m) => m.id === userId);
      if (userIdx < 0) {
        return;
      }
      const oldUser = messages[userIdx];
      if (oldUser.role !== 'user') {
        return;
      }

      const trimmed = newText.trim();
      if (trimmed.length === 0) {
        return;
      }

      const info = turnInfoByMessage.get(userId);
      const pairedAssistantIds = new Set(info?.assistantIds ?? []);
      const pairedAssistantModels = messages
        .filter((m) => pairedAssistantIds.has(m.id))
        .map((m) => m.modelId)
        .filter((m): m is string => Boolean(m));
      const wasCompare = pairedAssistantIds.size > 1;

      let modelsToRun: string[];
      if (wasCompare) {
        modelsToRun = [
          pairedAssistantModels[0] ?? compareModelA,
          pairedAssistantModels[1] ?? compareModelB,
        ];
      } else {
        modelsToRun = [pairedAssistantModels[0] ?? selectedModel];
      }

      const newPairId = wasCompare ? generateId() : undefined;
      const newPlaceholders: UIMessage[] = modelsToRun.map((model) => ({
        id: generateId(),
        role: 'assistant',
        content: '',
        isStreaming: true,
        timestamp: Date.now(),
        modelId: model,
        comparePairId: newPairId,
      }));

      const updatedUser: UIMessage = {
        ...oldUser,
        content: newText,
        timestamp: Date.now(),
      };

      const before = messages.slice(0, userIdx);
      const after = messages
        .slice(userIdx + 1)
        .filter((m) => !pairedAssistantIds.has(m.id));

      setMessages([...before, updatedUser, ...newPlaceholders, ...after]);
      setIsStreaming(true);

      const conversations = newPlaceholders.map((p) =>
        buildConversation(
          before,
          systemPrompt,
          newText,
          wasCompare ? (p.modelId ?? null) : null,
          preferenceBlock,
        ),
      );

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        await Promise.all(
          newPlaceholders.map((p, i) =>
            runStreamToMessage(
              p.id,
              conversations[i],
              p.modelId ?? selectedModel,
              controller.signal,
            ),
          ),
        );
      } finally {
        abortControllerRef.current = null;
        setIsStreaming(false);
      }
    },
    [
      messages,
      turnInfoByMessage,
      systemPrompt,
      selectedModel,
      compareModelA,
      compareModelB,
      preferenceBlock,
      runStreamToMessage,
    ],
  );

  // --- End regenerate / retry / edit ------------------------------------

  // --- Navigation rail ---------------------------------------------------
  const navAnchors = useMemo(
    () => buildNavAnchors(messages, messageToTurnMap, visibleTurnIds),
    [messages, messageToTurnMap, visibleTurnIds],
  );

  const navAnchorIds = useMemo(
    () => navAnchors.map((anchor) => anchor.id),
    [navAnchors],
  );

  const activeAnchorId = useScrollSpy(navAnchorIds, scrollContainerRef);

  const handleNavigateAnchor = useCallback((anchorId: string): void => {
    const el = document.getElementById(anchorId);
    if (!el) {
      return;
    }
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const navRailVisible = navAnchors.length > 1 && !selectionMode;

  // --- End navigation rail -----------------------------------------------

  const handleCompareModeChange = useCallback(
    (_event: ChangeEvent<HTMLInputElement>, checked: boolean): void => {
      setCompareMode(checked);
    },
    [],
  );

  // Aggregate session stats for the SessionDashboard.
  const sessionStats = useMemo<SessionStats | null>(() => {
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

  const canClearHistory = messages.length > 0 && !isStreaming;

  const pendingImportCount = pendingImport?.messages.length ?? 0;
  const pendingImportIsMarkdown = pendingImport?.fidelity === 'markdown';

  return (
    <>
      <ChatNavRail
        anchors={navAnchors}
        activeId={activeAnchorId}
        onNavigate={handleNavigateAnchor}
        visible={navRailVisible}
      />
      <Box
        sx={{
          display: 'flex',
          height: '100%',
          minHeight: 0,
        }}
      >
        <FilterSidebar
          open={isFilterSidebarOpen}
          onClose={handleCloseFilters}
          filters={filters}
          onChange={handleFiltersChange}
          availableModels={usedModels}
          resultCount={filterResultCount}
          totalCount={conversationTurns.length}
          tokenValues={tokenValues}
          latencyValues={latencyValues}
        />
        <Box
          sx={{
            flex: 1,
            minWidth: 0,
            height: '100%',
            minHeight: 0,
          }}
        >
          <Container
            maxWidth="md"
            sx={{
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              py: 2,
              gap: 2,
            }}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 2,
                flexWrap: 'wrap',
              }}
            >
              <Typography variant="h5" component="h1" sx={{ fontWeight: 600 }}>
                AI Project Architect
              </Typography>

              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.5,
                  flexWrap: 'wrap',
                }}
              >
                <TextField
                  size="small"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search session"
                  slotProps={{
                    htmlInput: { 'aria-label': 'Search session' },
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          <SearchIcon fontSize="small" />
                        </InputAdornment>
                      ),
                    },
                  }}
                  sx={{ minWidth: 220 }}
                />

                <Tooltip title="Toggle filters">
                  <span>
                    <Badge badgeContent={activeFilterCount} color="primary">
                      <IconButton
                        size="small"
                        onClick={handleToggleFilters}
                        aria-label="Toggle filters"
                        aria-expanded={isFilterSidebarOpen}
                        disabled={isStreaming}
                      >
                        <FilterListIcon fontSize="small" />
                      </IconButton>
                    </Badge>
                  </span>
                </Tooltip>

                {planIds.length > 0 ? (
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={
                      allPlansExpanded ? <UnfoldLessIcon /> : <UnfoldMoreIcon />
                    }
                    onClick={handleToggleAll}
                    disabled={isStreaming}
                  >
                    {allPlansExpanded ? 'Collapse all' : 'Expand all'}
                  </Button>
                ) : null}

                <FormControlLabel
                  control={
                    <Switch
                      size="small"
                      checked={compareMode}
                      onChange={handleCompareModeChange}
                      disabled={isStreaming}
                    />
                  }
                  label="Compare"
                />

                {compareMode ? (
                  <>
                    <FormControl size="small" sx={{ minWidth: 200 }}>
                      <InputLabel id="compare-model-a-label">Model A</InputLabel>
                      <Select
                        labelId="compare-model-a-label"
                        id="compare-model-a-select"
                        value={compareModelA}
                        label="Model A"
                        onChange={(event) => setCompareModelA(event.target.value)}
                        disabled={isStreaming}
                      >
                        {AVAILABLE_MODELS.map((option) => (
                          <MenuItem key={option.value} value={option.value}>
                            {option.label}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControl size="small" sx={{ minWidth: 200 }}>
                      <InputLabel id="compare-model-b-label">Model B</InputLabel>
                      <Select
                        labelId="compare-model-b-label"
                        id="compare-model-b-select"
                        value={compareModelB}
                        label="Model B"
                        onChange={(event) => setCompareModelB(event.target.value)}
                        disabled={isStreaming}
                      >
                        {AVAILABLE_MODELS.map((option) => (
                          <MenuItem key={option.value} value={option.value}>
                            {option.label}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>

                    <ModelQuotaBadge
                      model={compareModelA}
                      label={getModelLabel(compareModelA)}
                      remaining={quota?.remaining[compareModelA] ?? null}
                      limit={quota?.limits[compareModelA] ?? null}
                      allQuotas={allQuotaEntries}
                    />

                    <ModelQuotaBadge
                      model={compareModelB}
                      label={getModelLabel(compareModelB)}
                      remaining={quota?.remaining[compareModelB] ?? null}
                      limit={quota?.limits[compareModelB] ?? null}
                      allQuotas={allQuotaEntries}
                    />
                  </>
                ) : (
                  <>
                    <FormControl size="small" sx={{ minWidth: 240 }}>
                      <InputLabel id="model-select-label">Model</InputLabel>
                      <Select
                        labelId="model-select-label"
                        id="model-select"
                        value={selectedModel}
                        label="Model"
                        onChange={handleModelChange}
                        disabled={isStreaming}
                      >
                        {AVAILABLE_MODELS.map((option) => (
                          <MenuItem key={option.value} value={option.value}>
                            {option.label}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>

                    <ModelQuotaBadge
                      model={selectedModel}
                      label={getModelLabel(selectedModel)}
                      remaining={quota?.remaining[selectedModel] ?? null}
                      limit={quota?.limits[selectedModel] ?? null}
                      allQuotas={allQuotaEntries}
                    />
                  </>
                )}

                {isStreaming ? (
                  <Button
                    size="small"
                    variant="contained"
                    color="error"
                    startIcon={<StopCircleOutlinedIcon />}
                    onClick={handleStop}
                    aria-label="Stop generating response"
                  >
                    Stop
                  </Button>
                ) : null}

                <Tooltip
                  title={
                    lastPlanMermaidCode
                      ? 'View architecture diagram'
                      : 'No plan available to visualize'
                  }
                >
                  <span>
                    <IconButton
                      size="small"
                      onClick={handleOpenMermaidDialog}
                      aria-label="View architecture diagram"
                      disabled={isStreaming || lastPlanMermaidCode === null}
                    >
                      <AccountTreeOutlinedIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>

                <Tooltip title="Export">
                  <span>
                    <IconButton
                      size="small"
                      onClick={handleMainExportClick}
                      aria-label="Start export selection"
                      disabled={isStreaming || messages.length === 0}
                    >
                      <DownloadOutlinedIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>

                <ImportMenu
                  disabled={isStreaming}
                  onImport={handleImport}
                  onImportError={setErrorMessage}
                />

                <Tooltip title="System prompt">
                  <span>
                    <IconButton
                      size="small"
                      onClick={handleOpenPromptDialog}
                      aria-label="Open system prompt settings"
                      disabled={isStreaming}
                    >
                      <TuneIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>

                <Button
                  size="small"
                  variant="outlined"
                  color="error"
                  startIcon={<DeleteOutlinedIcon />}
                  onClick={handleOpenClearDialog}
                  disabled={!canClearHistory}
                >
                  Clear history
                </Button>
              </Box>
            </Box>

            <Alert
              severity="info"
              icon={<LockOutlinedIcon fontSize="small" />}
              variant="outlined"
              sx={{ py: 0.25 }}
            >
              Your data is stored only in this browser tab.
            </Alert>

            {sessionStats ? (
              <SessionDashboard
                stats={sessionStats}
                personalized={preferenceProfile.ready}
              />
            ) : null}

            <Paper
              ref={scrollContainerRef}
              elevation={0}
              variant="outlined"
              sx={{
                flex: 1,
                minHeight: 0,
                overflowY: 'auto',
                p: 2,
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
                bgcolor: 'background.default',
              }}
            >
              {messages.length === 0 ? (
                <Box
                  sx={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    px: 2,
                  }}
                >
                  <Typography variant="body1" color="text.secondary">
                    Describe your project idea to receive a structured development
                    plan, or ask a technical question.
                  </Typography>
                </Box>
              ) : visibleRows.length === 0 ? (
                <Box
                  sx={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    px: 2,
                  }}
                >
                  <Typography variant="body1" color="text.secondary">
                    No messages match your search or filters.
                  </Typography>
                </Box>
              ) : (
                visibleRows.map((row) => {
                  if (row.sides.length === 1) {
                    const messageId = row.sides[0].message.id;
                    return (
                      <SingleMessageRow
                        key={row.key}
                        side={row.sides[0]}
                        isSearching={isSearching}
                        expandedIds={expandedIds}
                        onToggleCard={handleToggleCard}
                        onDelete={handleDeleteMessage}
                        onCopy={handleCopyMessage}
                        onFeedback={handleMessageFeedback}
                        selectionMode={selectionMode}
                        selected={selectedMessageIds.has(messageId)}
                        onToggleSelected={handleToggleSelected}
                        onStartSelectionExport={handleStartSelectionExport}
                        hasPair={computeHasPair(row.sides[0].message)}
                        onRegenerate={handleRegenerate}
                        onRetryOrphanedUser={handleRetryOrphanedUser}
                        onEditMessage={handleEditMessage}
                        anyStreaming={isStreaming}
                      />
                    );
                  }

                  const left = row.sides[0];
                  const right = row.sides[1] ?? row.sides[0];
                  const pairId =
                    left.message.comparePairId ??
                    right.message.comparePairId ??
                    row.key;

                  return (
                    <ComparePairRow
                      key={row.key}
                      left={left}
                      right={right}
                      isSearching={isSearching}
                      expandedIds={expandedIds}
                      onToggleCard={handleToggleCard}
                      onDelete={handleDeleteMessage}
                      onCopy={handleCopyMessage}
                      onFeedback={handleMessageFeedback}
                      selectionMode={selectionMode}
                      leftSelected={selectedMessageIds.has(left.message.id)}
                      rightSelected={selectedMessageIds.has(right.message.id)}
                      onToggleSelected={handleToggleSelected}
                      onStartSelectionExport={handleStartSelectionExport}
                      diffModeEnabled={diffModePairs.has(pairId)}
                      onToggleDiffMode={handleToggleDiffMode}
                      leftHasPair={computeHasPair(left.message)}
                      rightHasPair={computeHasPair(right.message)}
                      onRegenerate={handleRegenerate}
                      onRetryOrphanedUser={handleRetryOrphanedUser}
                      onEditMessage={handleEditMessage}
                      anyStreaming={isStreaming}
                    />
                  );
                })
              )}
            </Paper>

            {selectionMode ? (
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 1,
                }}
              >
                <Button
                  variant="outlined"
                  startIcon={<ArrowBackIcon />}
                  onClick={handleExitSelectionMode}
                >
                  Back
                </Button>
                <ExportMenu
                  messages={selectedMessages}
                  onAfterExport={handleExitSelectionMode}
                  onExported={handleExported}
                  variant="button"
                />
              </Box>
            ) : (
              <ChatInput
                onSend={handleSend}
                disabled={isStreaming}
                onError={setErrorMessage}
              />
            )}

            <ErrorSnackbar
              open={errorMessage.length > 0}
              message={errorMessage}
              onClose={() => setErrorMessage('')}
            />

            <SuccessSnackbar
              open={successMessage.length > 0}
              message={successMessage}
              onClose={() => setSuccessMessage('')}
            />

            <Dialog
              open={isClearDialogOpen}
              onClose={handleCloseClearDialog}
              aria-labelledby="clear-history-dialog-title"
              aria-describedby="clear-history-dialog-description"
            >
              <DialogTitle id="clear-history-dialog-title">
                Clear chat history?
              </DialogTitle>
              <DialogContent>
                <DialogContentText id="clear-history-dialog-description">
                  This will permanently remove all messages in this browser tab.
                  The action cannot be undone.
                </DialogContentText>
              </DialogContent>
              <DialogActions>
                <Button onClick={handleCloseClearDialog}>Cancel</Button>
                <Button
                  onClick={handleConfirmClear}
                  color="error"
                  variant="contained"
                  autoFocus
                >
                  Clear
                </Button>
              </DialogActions>
            </Dialog>

            <Dialog
              open={pendingImport !== null}
              onClose={handleCancelImport}
              aria-labelledby="import-replace-dialog-title"
              aria-describedby="import-replace-dialog-description"
            >
              <DialogTitle id="import-replace-dialog-title">
                Replace current session?
              </DialogTitle>
              <DialogContent>
                <DialogContentText id="import-replace-dialog-description">
                  This will replace all messages currently in this browser tab
                  with {pendingImportCount} imported message
                  {pendingImportCount === 1 ? '' : 's'}.
                  {pendingImportIsMarkdown
                    ? ' Markdown import restores text context only; structured plan cards, metrics and compare pairs are not restored.'
                    : ''}
                  {' '}The action cannot be undone.
                </DialogContentText>
              </DialogContent>
              <DialogActions>
                <Button onClick={handleCancelImport}>Cancel</Button>
                <Button
                  onClick={handleConfirmImport}
                  color="primary"
                  variant="contained"
                  autoFocus
                >
                  Replace
                </Button>
              </DialogActions>
            </Dialog>

            <SystemPromptViewer
              open={isPromptDialogOpen}
              onClose={handleClosePromptDialog}
              prompt={promptSettings.prompt}
              templateId={promptSettings.templateId}
              onApply={handleApplyPrompt}
            />

            <MermaidViewerDialog
              open={isMermaidDialogOpen}
              onClose={handleCloseMermaidDialog}
              code={lastPlanMermaidCode}
            />
          </Container>
        </Box>
      </Box>

      <ScrollToBottomButton
        visible={isScrolledUp}
        onClick={handleScrollToBottom}
      />
    </>
  );
}

export default ChatPage;