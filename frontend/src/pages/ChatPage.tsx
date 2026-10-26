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
//   - A search box highlights matches across the FULL message content
//     (including text hidden inside collapsed plan cards).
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
//     profile.
//
// Stage 10 (Export to working artifacts):
//   - ExportMenu offers session exports and last-plan exports.
//
// Session import:
//   - ImportMenu exposes JSON (lossless) and MD (lossy) imports.
//
// Stage 11 (UX infrastructure, layout integration).
//
// Selection mode (per-message export).
//
// Filter sidebar (inline flex panel).
//
// History normalization.
//
// Parse cache.
//
// Single-scroll feed.
//
// Voice dictation.
//
// Success notifications.
//
// Navigation rail (right-hand, DeepSeek-style):
//   - ChatNavRail renders one marker per visible conversation turn
//     (requests plus orphaned answers). The rail is a pure client-side
//     navigation aid; active marker is derived from scroll position.
//   - The rail now shares a fixed flex container with the SearchMatchBar
//     (see the Search Session block below).
//
// Regenerate / retry / edit (post-Stage 15):
//   - Regenerate: streams a fresh response into the SAME message id.
//   - Retry: re-pairs an orphaned user message with a fresh reply.
//   - Edit: replaces a user message and re-streams its reply(ies).
//   - All three actions are disabled while any stream is active.
//
// Turn pairing source of truth: derived from `messages` and
// `messageToTurnMap`, not from the raw ConversationTurn objects.
//
// Retry and the timestamp guard (chatFilters.MAX_TURN_JOIN_GAP_MS):
//   - handleRetryOrphanedUser refreshes the user's timestamp in the
//     same synchronous block that creates the new assistant placeholder.
//
// Scroll-to-bottom button.
//
// Copy buttons.
//
// Mermaid viewer (in-UI architecture diagram).
//
// Auto-scroll policy (post-Stage 15 refinement):
//   - The feed scrolls ONLY on initial mount, session import, during an
//     active stream, and at stream completion. Any other message
//     mutation (rating, deleting, toggling a plan card, search query
//     change, dialog open, ...) leaves the scroll position untouched.
//
// Collapse-to-summary scroll (post-Stage 15 refinement):
//   - When a card is collapsed while the Summary section is outside the
//     feed's visible area, ChatPage smoothly scrolls the card's row back
//     to the top of the viewport. The exception is a card that is the
//     last visual row of the feed: collapsing it already reveals the
//     summary because there is nothing below to push it out of view.
//   - Compare-pair rows are exempt from the "last row" exception: one
//     side collapsing does not shrink the row because the other side
//     keeps the height, so the summary may still be hidden and the
//     scroll is required.
//   - The row anchor id used by the scroll is resolved through
//     resolveRowAnchorId: the outer row-level DOM id is rendered only
//     on the left side of a compare pair, so collapsing the right card
//     must fall back to the pair's first message id.
//   - The smooth scroll is scheduled to START only AFTER the collapse
//     CSS-grid animation has settled. Running both motions
//     simultaneously caused a visible shake in the feed. The current
//     delay is COLLAPSE_SCROLL_DELAY_MS = 1000 ms (a full second), which
//     is well beyond the ~250 ms animation, so the card is fully at
//     rest before the scroll begins.
//
// MUI v9 notes.
//
// React 19 note: use explicit ReactNode types.
//
// v0.13.0 (quota visibility).
//
// Active / inactive slider marks (v0.13.x).
//
// Search Session (v0.13.x, NON-DESTRUCTIVE navigator):
//   - The search input no longer filters the feed. It highlights
//     matches in place, both in Markdown assistant responses and in
//     structured plan cards (summary, stack, sections, risks) and user
//     requests.
//   - The single source of truth for matches is the DOM: every match
//     is a <mark data-search-match="true" data-message-id="...">.
//     ChatPage counts them with querySelectorAll inside a layout
//     effect, so per-message and per-turn counters are always in sync
//     with what the user actually sees.
//   - A SearchInput in the header shows "x / y" plus prev / next
//     buttons. On focus it selects the full current query so the user
//     can immediately overwrite it.
//   - Prev / next navigation walks the matches in document order
//     (which matches the reading order: user request first, then the
//     left side of a compare pair, then the right side).
//   - A SearchMatchBar is rendered to the LEFT of the ChatNavRail
//     inside a shared fixed flex container. It is only rendered when
//     the rail is visible (same breakpoint, same visibility rule) AND
//     the current query yields at least one match. Each match-bar row
//     mirrors the corresponding rail row and shows the match count of
//     that conversation turn.
//   - Navigating to a match inside a collapsed card force-expands
//     that card (via searchForceExpandedId, independent of the user's
//     own expandedIds). Moving away collapses the previous
//     force-expanded card automatically. Clearing the query or
//     switching to another match always restores the user's original
//     expansion state.
//   - While the search is active (query non-empty), the CSS-grid
//     expansion transition on IdeaCard is disabled, so scrollIntoView
//     always targets the final layout.
//   - The collapsed IdeaCard header shows a colored "N matches" badge
//     when it contains hidden matches. The card itself is NOT opened
//     by typing a query.
//   - The old "No messages match your search" placeholder is gone: the
//     search no longer hides messages. A placeholder is still shown
//     when the FilterSidebar hides every message.
//   - The filter header icon is disabled while the session is empty.
//
// Search effect ordering (fix for the "Cannot access 'visibleRows'
// before initialization" crash):
//   - Effect 1 (reset on query change) is declared early: it does not
//     reference visibleRows, so it can live above the visibleRows memo.
//   - Effects 2, 3 and 4 (match counting, current-class application
//     and deferred scroll) are declared AFTER the visibleRows memo,
//     because their dependency arrays reference visibleRows. Declaring
//     them above its definition would hit the const declaration's
//     temporal dead zone and throw a ReferenceError at render time.
//
// Scroll-to-bottom visibility guard:
//   - The FAB must not appear when the feed cannot scroll (empty
//     session, everything filtered out, or short content). We track
//     feed overflow via a layout effect (message/filter changes) plus
//     ResizeObserver (viewport changes), and combine it with the
//     user's own scroll position when deciding whether the FAB is
//     visible.
//
// v0.15.1 (dynamic OpenRouter whitelist):
//   - The model selector is now populated from getAllModels() (the
//     merged static + dynamic registry) instead of directly from
//     AVAILABLE_MODELS.
//   - useOpenRouterModels() runs once on mount. When the fetch
//     succeeds, registerDynamicModels updates the registry and the
//     hook's internal setState re-renders ChatPage, so getAllModels()
//     returns the extended list on the next pass.
//   - AVAILABLE_MODELS is still imported for the initial selectedModel
//     value. The initial value must be the first static Groq model so
//     it matches the backend's DEFAULT_MODEL regardless of any dynamic
//     registry state.
//
// v0.15.2 (quota sync on early abort):
//   - The backend now emits the SSE quota payload as the FIRST event,
//     so under normal conditions the badge updates as soon as the
//     request is accepted (see chatController.ts).
//   - runStreamToMessage tracks a per-request quotaReceived flag. If
//     no quota payload ever arrives (abort before the first chunk,
//     network error, JSON error response before SSE starts), the
//     finally block calls refreshQuota() from useQuotaStatus, which
//     re-issues GET /api/quota and resynchronizes the badge with the
//     authoritative server-side counter.
//   - This fallback fires only when SSE never delivered quota for the
//     request, so successful streams do not pay an extra round-trip.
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
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Switch,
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
import type { RangeMark } from '../components/chat/RangeFilterControl';
import ScrollToBottomButton from '../components/chat/ScrollToBottomButton';
import SearchInput from '../components/chat/SearchInput';
import SearchMatchBar from '../components/chat/SearchMatchBar';
import SessionDashboard from '../components/chat/SessionDashboard';
import type { SessionStats } from '../components/chat/SessionDashboard';
import SystemPromptViewer from '../components/chat/SystemPromptViewer';
import ErrorSnackbar from '../components/common/ErrorSnackbar';
import SuccessSnackbar from '../components/common/SuccessSnackbar';
import { useScrolledUp } from '../hooks/useScrolledUp';
import { useScrollSpy } from '../hooks/useScrollSpy';
import { useQuotaStatus } from '../hooks/useQuotaStatus';
import { useOpenRouterModels } from '../hooks/useOpenRouterModels';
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
import { getAllModels } from '../utils/modelRegistry';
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

// Delay between the start of the collapse animation and the forced
// smooth scroll. Set to a full second (1000 ms) so the ~250 ms
// grid-template-rows animation has long finished and the feed has
// reached its final layout before the scroll begins. This eliminates
// the visible shake that occurred when both motions ran at once. The
// search-active fast path (delayMs === 0) is unaffected: while a query
// is active the card transition is disabled, so scrolling on the next
// frame is already correct.
const COLLAPSE_SCROLL_DELAY_MS = 1000;

// Per-turn pairing info used by the regenerate / retry / edit handlers
// and by the auto-scroll effect.
interface TurnInfo {
  userId: string | null;
  assistantIds: string[];
}

function ChatPage() {
  const [messages, setMessages] = useState<UIMessage[]>(() => loadHistory());
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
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
  const [isMermaidDialogOpen, setIsMermaidDialogOpen] = useState(false);
  const [compareMode, setCompareMode] = useState(false);
  const [compareModelA, setCompareModelA] = useState<string>(
    DEFAULT_COMPARE_MODEL_A,
  );
  const [compareModelB, setCompareModelB] = useState<string>(
    DEFAULT_COMPARE_MODEL_B,
  );
  const [diffModePairs, setDiffModePairs] = useState<Set<string>>(new Set());
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedMessageIds, setSelectedMessageIds] = useState<Set<string>>(
    new Set(),
  );
  const [filters, setFilters] = useState<ChatFilters>(() => ({
    ...DEFAULT_FILTERS,
  }));
  const [isFilterSidebarOpen, setIsFilterSidebarOpen] = useState(false);
  const [pendingImport, setPendingImport] = useState<ImportResult | null>(null);
  // Tracks whether the feed currently has enough content to scroll.
  // Used together with isScrolledUp to prevent the ScrollToBottomButton
  // from appearing when the feed is empty, fully filtered out, or short
  // enough that no scrollbar exists. Without this guard the button
  // remains visible after deletions because the useScrolledUp hook has
  // no way to observe content shrinking without a scroll event.
  const [feedHasOverflow, setFeedHasOverflow] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // --- Search session state ---------------------------------------------
  const [totalMatches, setTotalMatches] = useState(0);
  const [matchCountByMessage, setMatchCountByMessage] = useState<
    Map<string, number>
  >(() => new Map());
  const [currentMatchIndex, setCurrentMatchIndex] = useState(0);
  const [searchForceExpandedId, setSearchForceExpandedId] = useState<
    string | null
  >(null);
  const pendingScrollToMatchRef = useRef(false);

  // --- End search session state -----------------------------------------

  // v0.15.2: refresh is now consumed by runStreamToMessage as a
  // fallback when SSE never delivered a quota payload for a request
  // (early abort, network error, JSON error response before SSE
  // starts). The hook already exposed refresh(); we only destructure
  // it under a descriptive local name to keep the call sites readable.
  const { quota, refresh: refreshQuota, applyStreamQuota } = useQuotaStatus();

  // v0.15.1: dynamic OpenRouter free-model whitelist.
  //
  // The hook fetches GET /api/models/openrouter-free once on mount and
  // registers the result in utils/modelRegistry. When the fetch
  // succeeds, the hook's internal setState re-renders ChatPage, so the
  // getAllModels() calls in the JSX below return the extended list on
  // the next pass. On failure the registry is unchanged, and the
  // selector keeps showing only the static Groq + Google models.
  //
  // The return value is intentionally ignored here: reactivity is
  // driven by the hook's internal state, and getAllModels() returns a
  // cached snapshot (see rebuildSnapshot in modelRegistry.ts), so no
  // additional state or memoization is required at this level.
  useOpenRouterModels();

  const abortControllerRef = useRef<AbortController | null>(null);

  const parseCacheRef = useRef<
    Map<string, { content: string; parsed: ProjectResponse | null }>
  >(new Map());

  const prevStreamingIdsRef = useRef<Set<string>>(new Set());

  const pendingScrollToBottomRef = useRef(true);

  // Cancellation handle for the scheduled collapse-scroll. Stores either
  // a cancelAnimationFrame or a clearTimeout closure, so a new toggle
  // (and unmount) can cancel a pending scroll reliably.
  const pendingCollapseScrollCancelRef = useRef<(() => void) | null>(null);

  const isScrolledUp = useScrolledUp(scrollContainerRef);

  useEffect(() => {
    if (!isStreaming) {
      saveHistory(messages);
    }
  }, [messages, isStreaming]);

  // Cancel any pending collapse-scroll on unmount so a delayed scroll
  // cannot fire after the feed has been torn down.
  useEffect(() => {
    return () => {
      if (pendingCollapseScrollCancelRef.current) {
        pendingCollapseScrollCancelRef.current();
        pendingCollapseScrollCancelRef.current = null;
      }
    };
  }, []);

  // --- Search session effects (part 1) ----------------------------------
  //
  // Effect 1: reset the search navigation state whenever the query
  // changes. The remaining search effects (Effects 2, 3, 4 - match
  // counting, current-class application and deferred scroll) are
  // declared further below, AFTER the visibleRows memo they depend on
  // is computed. See the "Search session effects (part 2)" block.
  useEffect(() => {
    setSearchForceExpandedId(null);
    setCurrentMatchIndex(0);
    pendingScrollToMatchRef.current = false;
  }, [searchQuery]);

  // --- End search session effects (part 1) ------------------------------

  // --- Search session navigation ----------------------------------------

  const navigateToMatch = useCallback(
    (targetIndex: number): void => {
      if (totalMatches === 0) {
        return;
      }
      const container = scrollContainerRef.current;
      if (!container) {
        return;
      }
      const marks = container.querySelectorAll<HTMLElement>(
        'mark[data-search-match]',
      );
      if (marks.length === 0) {
        return;
      }
      const clamped =
        ((targetIndex % marks.length) + marks.length) % marks.length;
      const targetMark = marks[clamped];
      const messageId = targetMark.getAttribute('data-message-id');
      if (!messageId) {
        return;
      }

      setCurrentMatchIndex(clamped);

      const userExpanded = expandedIds.has(messageId);
      if (!userExpanded) {
        // Force this card open so the match is visible.
        setSearchForceExpandedId(messageId);
      } else if (
        searchForceExpandedId !== null &&
        searchForceExpandedId !== messageId
      ) {
        // The previously force-expanded card is no longer the target
        // and the target card is already open by the user. Collapse
        // the previous forced card.
        setSearchForceExpandedId(null);
      }

      pendingScrollToMatchRef.current = true;
    },
    [totalMatches, expandedIds, searchForceExpandedId],
  );

  const handleNextMatch = useCallback((): void => {
    if (totalMatches === 0) {
      return;
    }
    navigateToMatch(currentMatchIndex + 1);
  }, [totalMatches, currentMatchIndex, navigateToMatch]);

  const handlePrevMatch = useCallback((): void => {
    if (totalMatches === 0) {
      return;
    }
    navigateToMatch(currentMatchIndex - 1);
  }, [totalMatches, currentMatchIndex, navigateToMatch]);

  // --- End search session navigation ------------------------------------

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
    setSearchForceExpandedId(null);
    setCurrentMatchIndex(0);
    setTotalMatches(0);
    setMatchCountByMessage(new Map());
    pendingScrollToMatchRef.current = false;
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

  const handleOpenMermaidDialog = useCallback((): void => {
    setIsMermaidDialogOpen(true);
  }, []);

  const handleCloseMermaidDialog = useCallback((): void => {
    setIsMermaidDialogOpen(false);
  }, []);

  const systemPrompt = promptSettings.prompt;

  const preferenceProfile = useMemo(
    () => computePreferenceProfile(messages),
    [messages],
  );

  const preferenceBlock = useMemo(
    () => formatPreferenceBlock(preferenceProfile),
    [preferenceProfile],
  );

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

  const handleToggleFilters = useCallback((): void => {
    setIsFilterSidebarOpen((prev) => !prev);
  }, []);

  const handleCloseFilters = useCallback((): void => {
    setIsFilterSidebarOpen(false);
  }, []);

  const handleFiltersChange = useCallback((next: ChatFilters): void => {
    setFilters(next);
  }, []);

  const handleStop = useCallback((): void => {
    abortControllerRef.current?.abort();
  }, []);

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

  const handleScrollToBottom = useCallback((): void => {
    const container = scrollContainerRef.current;
    if (!container) {
      return;
    }
    container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
  }, []);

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

  const handleMessageFeedback = useCallback(
    (id: string, feedback: MessageFeedback | undefined): void => {
      setMessages((prev) =>
        prev.map((m) => (m.id === id ? { ...m, feedback } : m)),
      );
    },
    [],
  );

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

  const handleExported = useCallback((filename: string): void => {
    setSuccessMessage(`Saved as "${filename}".`);
  }, []);

  const applyImportedSession = useCallback((result: ImportResult): void => {
    pendingScrollToBottomRef.current = true;
    setMessages(result.messages);
    setExpandedIds(new Set());
    setSearchQuery('');
    setSearchForceExpandedId(null);
    setCurrentMatchIndex(0);
    setTotalMatches(0);
    setMatchCountByMessage(new Map());
    pendingScrollToMatchRef.current = false;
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
      // v0.15.2: per-request flag tracking whether at least one SSE
      // quota payload was received. The backend now emits the quota
      // snapshot as the FIRST event, so under normal conditions this
      // becomes true before the first content chunk arrives. If the
      // stream is aborted (Stop button) or fails before any event is
      // delivered, quotaReceived stays false and the finally block
      // re-issues GET /api/quota through refreshQuota(), so the badge
      // reflects the server-side truth even when SSE never delivered
      // it. The flag is scoped to this invocation (per request), so
      // compare-mode pairs track their quota independently: a stream
      // that received quota does not trigger a fallback refresh, and
      // a stream that did not does not block its sibling.
      let quotaReceived = false;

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
            quotaReceived = true;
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

        // v0.15.2: fallback quota sync. If the stream did not deliver
        // any quota payload (early abort, network failure, JSON error
        // before SSE, or a pre-0.15.2 backend that only emitted quota
        // before [DONE] but the stream failed before reaching it),
        // pull the authoritative snapshot. This is silent and matches
        // what a page reload would show. The call is skipped for
        // successful streams that already received quota as the first
        // SSE event, so no extra round-trip is paid in the common
        // case. In compare mode both halves run independently: if
        // neither delivered quota, two refreshes fire (idempotent,
        // same final value), which is acceptable.
        if (!quotaReceived) {
          refreshQuota();
        }
      }
    },
    [applyStreamQuota, refreshQuota],
  );

  const handleSend = useCallback(
    async (text: string): Promise<void> => {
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

  // Ids of the messages that belong to the last visual row of the feed.
  // Used by handleToggleCard to decide whether collapsing this card
  // already reveals its summary naturally (nothing below to push it up).
  //
  // The exception only applies to a standalone card: for a compare pair,
  // collapsing one side does not shrink the row because the other side
  // keeps the height, so the summary may still be hidden and the
  // collapse-to-summary scroll is required. Hence, for pair rows the
  // set is intentionally left empty.
  const lastRowMessageIds = useMemo<Set<string>>(() => {
    if (renderedRows.length === 0) {
      return new Set<string>();
    }
    const lastRow = renderedRows[renderedRows.length - 1];
    if (lastRow.sides.length !== 1) {
      return new Set<string>();
    }
    return new Set<string>(lastRow.sides.map((side) => side.message.id));
  }, [renderedRows]);

  // Resolve a message id to the id that is actually rendered as the
  // row-level DOM anchor. ComparePairRow emits the anchor on the LEFT
  // side only, so collapsing the RIGHT card of a pair must fall back to
  // the pair's first message id. SingleMessageRow emits the anchor on
  // the message itself, so single messages are returned unchanged.
  const resolveRowAnchorId = useCallback(
    (messageId: string): string => {
      const message = messages.find((m) => m.id === messageId);
      if (!message) {
        return messageId;
      }
      if (message.comparePairId) {
        const firstInPair = messages.find(
          (m) => m.comparePairId === message.comparePairId,
        );
        return firstInPair ? firstInPair.id : messageId;
      }
      return messageId;
    },
    [messages],
  );

  const handleToggleCard = useCallback((id: string): void => {
    const wasExpanded = expandedIds.has(id);

    // Cancel any pending collapse-scroll from a previous toggle: only
    // the most recent collapse action drives the follow-up scroll.
    if (pendingCollapseScrollCancelRef.current) {
      pendingCollapseScrollCancelRef.current();
      pendingCollapseScrollCancelRef.current = null;
    }

    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });

    if (!wasExpanded) {
      // Expanding: keep the current scroll position untouched.
      return;
    }

    // A force-expanded (search-driven) card does not visually collapse
    // on toggle, so there is nothing meaningful to scroll to.
    if (searchForceExpandedId === id) {
      return;
    }

    // Collapsing. If the card is the last visual row, collapsing it
    // already reveals the summary because there is nothing below to
    // push it out of view. Skip the forced scroll in that case.
    if (lastRowMessageIds.has(id)) {
      return;
    }

    const container = scrollContainerRef.current;
    if (!container) {
      return;
    }

    // Locate the Summary section of the collapsing card. IdeaCard
    // renders the `data-summary-id` attribute on the summary wrapper.
    const summaryEl = container.querySelector<HTMLElement>(
      `[data-summary-id="${id}"]`,
    );
    if (!summaryEl) {
      return;
    }

    // The DOM has not been re-rendered yet (React batches the state
    // update), so these measurements reflect the expanded card - i.e.
    // "the moment of closing". If the summary is already visible, no
    // forced scroll is needed.
    const summaryRect = summaryEl.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    const summaryVisible =
      summaryRect.bottom > containerRect.top &&
      summaryRect.top < containerRect.bottom;
    if (summaryVisible) {
      return;
    }

    // Resolve the row anchor id. For the right card of a compare pair
    // the row-level DOM id is rendered on the left side only, so we
    // must fall back to the first message of the same pair.
    const anchorMessageId = resolveRowAnchorId(id);

    // The card body runs a ~250 ms CSS-grid height transition on
    // collapse. If that transition is active, wait for it to finish
    // before starting the smooth scroll; running both motions at once
    // causes visible jitter in the feed. The delay is set to a full
    // second (COLLAPSE_SCROLL_DELAY_MS) so the card is fully at rest
    // before the scroll begins. While the search is active (query
    // non-empty) the transition is disabled in IdeaCard, so we scroll
    // on the next animation frame instead.
    const animationActive = !searchQuery.trim();
    const delayMs = animationActive ? COLLAPSE_SCROLL_DELAY_MS : 0;

    if (delayMs === 0) {
      const rafId = window.requestAnimationFrame(() => {
        pendingCollapseScrollCancelRef.current = null;
        const anchorEl = document.getElementById(
          anchorDomId(anchorMessageId),
        );
        if (anchorEl) {
          anchorEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
      pendingCollapseScrollCancelRef.current = () =>
        window.cancelAnimationFrame(rafId);
    } else {
      const timeoutId = window.setTimeout(() => {
        pendingCollapseScrollCancelRef.current = null;
        const anchorEl = document.getElementById(
          anchorDomId(anchorMessageId),
        );
        if (anchorEl) {
          anchorEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, delayMs);
      pendingCollapseScrollCancelRef.current = () =>
        window.clearTimeout(timeoutId);
    }
  }, [
    expandedIds,
    lastRowMessageIds,
    resolveRowAnchorId,
    searchForceExpandedId,
    searchQuery,
  ]);

  const handleToggleAll = useCallback((): void => {
    setExpandedIds((prev) => {
      if (planIds.length === 0) {
        return prev;
      }
      const everyExpanded = planIds.every((id) => prev.has(id));
      return everyExpanded ? new Set() : new Set(planIds);
    });
  }, [planIds]);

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

  const turnInfoByMessage = useMemo<Map<string, TurnInfo>>(() => {
    const map = new Map<string, TurnInfo>();

    const turnGroups = new Map<
      string,
      { userId: string | null; assistantIds: string[] }
    >();

    for (const message of messages) {
      const turnId = messageToTurnMap.get(message.id);
      if (!turnId) {
        continue;
      }
      let group = turnGroups.get(turnId);
      if (!group) {
        group = { userId: null, assistantIds: [] };
        turnGroups.set(turnId, group);
      }
      if (message.role === 'user') {
        if (group.userId === null) {
          group.userId = message.id;
        }
      } else if (message.role === 'assistant') {
        group.assistantIds.push(message.id);
      }
    }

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

    if (pendingScrollToBottomRef.current) {
      pendingScrollToBottomRef.current = false;
      container.scrollTop = container.scrollHeight;
      return;
    }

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

    const resolveRequestId = (messageId: string): string => {
      const info = turnInfoByMessage.get(messageId);
      return info?.userId ?? messageId;
    };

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

    const justFinishedIds: string[] = [];
    for (const id of prevStreamingIds) {
      if (!currentStreamingIds.has(id) && messages.some((m) => m.id === id)) {
        justFinishedIds.push(id);
      }
    }

    if (justFinishedIds.length === 0) {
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

  const usedModels = useMemo<string[]>(() => {
    const set = new Set<string>();
    for (const message of messages) {
      if (message.role === 'assistant' && message.modelId) {
        set.add(message.modelId);
      }
    }
    return Array.from(set);
  }, [messages]);

  const tokenMarks = useMemo<RangeMark[]>(() => {
    const marks: RangeMark[] = [];
    for (const turn of conversationTurns) {
      if (turn.totalTokens > 0) {
        marks.push({
          value: turn.totalTokens,
          active: visibleTurnIds === null || visibleTurnIds.has(turn.id),
        });
      }
    }
    return marks;
  }, [conversationTurns, visibleTurnIds]);

  const latencyMarks = useMemo<RangeMark[]>(() => {
    const marks: RangeMark[] = [];
    for (const turn of conversationTurns) {
      if (turn.maxLatencyMs !== null && turn.maxLatencyMs > 0) {
        marks.push({
          value: turn.maxLatencyMs,
          active: visibleTurnIds === null || visibleTurnIds.has(turn.id),
        });
      }
    }
    return marks;
  }, [conversationTurns, visibleTurnIds]);

  const filterResultCount =
    visibleTurnIds !== null
      ? visibleTurnIds.size
      : conversationTurns.length;

  // Search no longer participates in filtering: matches are highlighted
  // in place. visibleRows only reflects FilterSidebar visibility.
  const visibleRows = useMemo(() => {
    let rows = renderedRows;
    if (visibleMessageIds !== null) {
      rows = rows.filter((row) =>
        row.sides.every((side) => visibleMessageIds.has(side.message.id)),
      );
    }
    return rows;
  }, [renderedRows, visibleMessageIds]);

  // Track whether the feed currently has enough content to scroll. The
  // useScrolledUp hook only observes scroll events, so it cannot detect
  // content shrinking (deletions, filters) or the absence of a
  // scrollbar. feedHasOverflow is the authoritative source for "can the
  // user scroll at all". Deps on messages / visibleRows cover all
  // content-driven changes; ResizeObserver covers viewport changes.
  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) {
      return;
    }
    const checkOverflow = (): void => {
      setFeedHasOverflow(
        container.scrollHeight > container.clientHeight + 4,
      );
    };
    checkOverflow();
    const observer = new ResizeObserver(checkOverflow);
    observer.observe(container);
    return () => {
      observer.disconnect();
    };
  }, [messages, visibleRows]);

  // --- Search session effects (part 2) ----------------------------------
  //
  // Effects 2, 3 and 4 are declared HERE, after visibleRows is computed,
  // because their dependency arrays reference that memo. Declaring them
  // above the `const visibleRows = useMemo(...)` line would hit the
  // const declaration's temporal dead zone and throw a ReferenceError
  // ("Cannot access 'visibleRows' before initialization") at render
  // time. Effect 1 (query reset) is declared earlier and does not need
  // visibleRows, so it lives with the search state block.

  // Effect 2: recompute match counts from the DOM. The DOM is the
  // single source of truth: marks are emitted by HighlightedText and
  // rehypeSearchHighlight, and every visible message contributes its
  // marks in document order.
  //
  // Deliberately NOT depending on currentMatchIndex or expandedIds:
  // depending on them would cause a render loop (the effect sets
  // currentMatchIndex, which would re-trigger it). visibleRows and
  // searchQuery are the only inputs that can change the set of marks.
  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || !searchQuery.trim()) {
      setTotalMatches(0);
      setMatchCountByMessage(new Map());
      setCurrentMatchIndex(0);
      return;
    }
    const marks = container.querySelectorAll<HTMLElement>(
      'mark[data-search-match]',
    );
    const byMessage = new Map<string, number>();
    marks.forEach((mark) => {
      const id = mark.getAttribute('data-message-id');
      if (id) {
        byMessage.set(id, (byMessage.get(id) ?? 0) + 1);
      }
    });
    setTotalMatches(marks.length);
    setMatchCountByMessage(byMessage);
    setCurrentMatchIndex((prev) =>
      Math.min(prev, Math.max(0, marks.length - 1)),
    );
  }, [visibleRows, searchQuery]);

  // Effect 3: apply the current-match CSS class to the mark at the
  // current index. Uses useLayoutEffect so the class is on the DOM
  // before the browser paints.
  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) {
      return;
    }
    container
      .querySelectorAll<HTMLElement>('mark.current-match')
      .forEach((mark) => mark.classList.remove('current-match'));
    if (!searchQuery.trim() || totalMatches === 0) {
      return;
    }
    const marks = container.querySelectorAll<HTMLElement>(
      'mark[data-search-match]',
    );
    const current = marks[currentMatchIndex];
    if (current) {
      current.classList.add('current-match');
    }
  }, [currentMatchIndex, totalMatches, searchQuery, visibleRows]);

  // Effect 4: perform the deferred smooth scroll after the search
  // navigator commits a new match index or forces a new card to expand.
  // Runs after Effect 3, so the current-match class is already on the
  // correct mark and scrollIntoView targets the final layout (the
  // expanded card has already been rendered by this point because
  // IdeaCard is a child component and its DOM updates before parent
  // layout effects run).
  useLayoutEffect(() => {
    if (!pendingScrollToMatchRef.current) {
      return;
    }
    if (!searchQuery.trim() || totalMatches === 0) {
      pendingScrollToMatchRef.current = false;
      return;
    }
    const container = scrollContainerRef.current;
    if (!container) {
      pendingScrollToMatchRef.current = false;
      return;
    }
    const marks = container.querySelectorAll<HTMLElement>(
      'mark[data-search-match]',
    );
    const target = marks[currentMatchIndex];
    if (target) {
      target.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    pendingScrollToMatchRef.current = false;
  }, [
    currentMatchIndex,
    searchForceExpandedId,
    totalMatches,
    searchQuery,
  ]);

  // --- End search session effects (part 2) ------------------------------

  // --- Search match aggregation per anchor -----------------------------

  // Map anchorDomId(messageId) -> messageId, so each NavAnchor can be
  // mapped back to the underlying message and, through that, to its
  // conversation turn.
  const anchorMessageIdMap = useMemo<Map<string, string>>(() => {
    const map = new Map<string, string>();
    for (const message of messages) {
      map.set(anchorDomId(message.id), message.id);
    }
    return map;
  }, [messages]);

  const matchCountByTurn = useMemo<Map<string, number>>(() => {
    const map = new Map<string, number>();
    for (const [messageId, count] of matchCountByMessage) {
      const turnId = messageToTurnMap.get(messageId);
      if (turnId) {
        map.set(turnId, (map.get(turnId) ?? 0) + count);
      }
    }
    return map;
  }, [matchCountByMessage, messageToTurnMap]);

  // --- End search match aggregation per anchor -------------------------

  const handleRegenerate = useCallback(
    async (assistantId: string): Promise<void> => {
      const target = messages.find((m) => m.id === assistantId);
      if (!target || target.role !== 'assistant' || target.isStreaming) {
        return;
      }
      const info = turnInfoByMessage.get(assistantId);
      if (!info || info.userId === null) {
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

  // Per-anchor match counts, resolved from the per-turn map through the
  // anchor -> message -> turn chain.
  const matchCountByAnchor = useMemo<Map<string, number>>(() => {
    const map = new Map<string, number>();
    for (const anchor of navAnchors) {
      const messageId = anchorMessageIdMap.get(anchor.id);
      const turnId = messageId
        ? messageToTurnMap.get(messageId) ?? null
        : null;
      map.set(anchor.id, turnId ? (matchCountByTurn.get(turnId) ?? 0) : 0);
    }
    return map;
  }, [navAnchors, anchorMessageIdMap, messageToTurnMap, matchCountByTurn]);

  const shouldShowMatchBar =
    searchQuery.trim().length > 0 && totalMatches > 0 && navRailVisible;

  // --- End navigation rail -----------------------------------------------

  const handleCompareModeChange = useCallback(
    (_event: ChangeEvent<HTMLInputElement>, checked: boolean): void => {
      setCompareMode(checked);
    },
    [],
  );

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

  // The FAB must be hidden whenever the feed cannot scroll, regardless
  // of any stale isScrolledUp state left behind by a deletion or by an
  // initial render with an empty session.
  const showScrollToBottom =
    isScrolledUp && feedHasOverflow && messages.length > 0;

  // v0.15.1: model options for the selectors. getAllModels() returns a
  // cached snapshot (rebuilt only when registerDynamicModels marks the
  // registry dirty), so calling it here on every render is cheap and
  // returns a stable reference between mutations.
  //
  // Reactivity comes from useOpenRouterModels() above: its internal
  // setState re-renders ChatPage when the fetch completes, and this
  // re-render is the trigger that makes getAllModels() return the
  // extended list.
  const modelOptions = getAllModels();

  return (
    <>
      {navRailVisible ? (
        <Box
          sx={{
            position: 'fixed',
            right: 16,
            top: '50%',
            transform: 'translateY(-50%)',
            display: { xs: 'none', lg: 'flex' },
            gap: 1,
            alignItems: 'flex-start',
            maxHeight: '70vh',
            overflowY: 'auto',
            zIndex: (theme) => theme.zIndex.drawer - 1,
            '&::-webkit-scrollbar': { width: 0 },
            scrollbarWidth: 'none',
          }}
        >
          {shouldShowMatchBar ? (
            <SearchMatchBar
              anchors={navAnchors}
              matchCountByAnchor={matchCountByAnchor}
            />
          ) : null}
          <ChatNavRail
            anchors={navAnchors}
            activeId={activeAnchorId}
            onNavigate={handleNavigateAnchor}
            visible={true}
          />
        </Box>
      ) : null}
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
          tokenMarks={tokenMarks}
          latencyMarks={latencyMarks}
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
                <SearchInput
                  value={searchQuery}
                  onChange={setSearchQuery}
                  currentIndex={currentMatchIndex}
                  totalMatches={totalMatches}
                  onPrev={handlePrevMatch}
                  onNext={handleNextMatch}
                />

                <Tooltip title="Toggle filters">
                  <span>
                    <Badge badgeContent={activeFilterCount} color="primary">
                      <IconButton
                        size="small"
                        onClick={handleToggleFilters}
                        aria-label="Toggle filters"
                        aria-expanded={isFilterSidebarOpen}
                        disabled={isStreaming || messages.length === 0}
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
                        {modelOptions.map((option) => (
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
                        {modelOptions.map((option) => (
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
                        {modelOptions.map((option) => (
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
                    No messages match your filters.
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
                        query={searchQuery}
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
                        forceExpanded={messageId === searchForceExpandedId}
                        matchCount={
                          matchCountByMessage.get(messageId) ?? 0
                        }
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
                      query={searchQuery}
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
                      leftForceExpanded={
                        left.message.id === searchForceExpandedId
                      }
                      rightForceExpanded={
                        right.message.id === searchForceExpandedId
                      }
                      leftMatchCount={
                        matchCountByMessage.get(left.message.id) ?? 0
                      }
                      rightMatchCount={
                        matchCountByMessage.get(right.message.id) ?? 0
                      }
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
        visible={showScrollToBottom}
        onClick={handleScrollToBottom}
      />
    </>
  );
}

export default ChatPage;