// v0.18.23: match the privacy-note separator to the response-metrics divider.
// v0.18.24: the left sidebar toolbar can slide off-screen and persist its visibility.
// Main chat page: message feed, model selector, input, streaming state,
// error surface, session-wide search and expand/collapse controls.
//
// v0.16.2: chat state (messages / isStreaming / promptSettings) is now
// received from AppShell as props. ChatPage no longer owns the persisted
// state; it only owns view-level state (expanded cards, compare mode,
// filters, selection mode, dialogs, search, quota-driven live state).
// This is the minimal lift required so SessionDashboard can render in
// GlobalNavBar.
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
//     "ai-chat-history" (by AppShell) and restored on mount (by AppShell).
//
// Stage 7 (Transparency and prompt customization):
//   - A "System Prompt" button opens a modal for inspecting, editing
//     and templating the system prompt sent with every request.
//   - Prompt settings live in AppShell; ChatPage receives them as props.
//
// Stage 8 (Multi-LLM compare mode):
//   - A "Compare" icon toggles the single-model input into a pair of
//     model selectors (Model A / Model B).
//   - One user message triggers two PARALLEL requests to POST /api/chat.
//
// Stage 9 (Metrics and quality assessment):
//   - Each assistant response is timed on the client.
//   - Token usage is delivered as a final SSE chunk.
//   - MessageMetricsBar renders latency, tokens, thumbs up / down, and
//     the regenerate trigger.
//   - SessionDashboard used to render here; in v0.16.2 it moved to
//     GlobalNavBar so the aggregate stats live in the top bar.
//
// Adaptive planning (preferences from feedback):
//   - Thumbs up / thumbs down ratings feed a lightweight preference
//     profile computed in AppShell and passed as a prop.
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
//   - The rail shares a fixed flex container with the SearchMatchBar.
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
// v0.18.2 (ARCH control-surface refinement):
//   - Model selectors, quota badges and their option menu receive
//     dedicated translucent dark-blue surfaces.
//   - Clear History uses a wider expanded state so its full label remains
//     visible without changing the compact icon-only state.
//   - ChatInput receives the dark gradient and border without overriding
//     its intrinsic height or internal TextField padding.
// v0.18.22 (Privacy disclosure):
//   - Replaced the privacy lock icon with an accessible information tooltip
//     describing external AI-provider data handling.
//   - Added an AI-response accuracy reminder beside the browser-storage note.
//
// Collapse-to-summary scroll (post-Stage 15 refinement):
//   - When a card is collapsed while the Summary section is outside the
//     feed's visible area, ChatPage smoothly scrolls the card's row back
//     to the top of the viewport. The exception is a card that is the
//     last visual row of the feed: collapsing it already reveals the
//     summary because there is nothing below to push it out of view.
//   - Compare-pair rows are exempt from the "last row" exception.
//   - The row anchor id used by the scroll is resolved through
//     resolveRowAnchorId: the outer row-level DOM id is rendered only
//     on the left side of a compare pair, so collapsing the right card
//     must fall back to the pair's first message id.
//   - The smooth scroll is scheduled to START only AFTER the collapse
//     CSS-grid animation has settled (COLLAPSE_SCROLL_DELAY_MS = 1000 ms).
//
// MUI v9 notes:
//   - layout props (alignItems, justifyContent, display, gap, flexWrap)
//     must be passed via sx, not as direct component props.
//   - TextField uses slotProps.htmlInput / slotProps.input, never
//     inputProps / InputProps.
//   - Switch onChange signature is
//     (event: ChangeEvent<HTMLInputElement>, checked: boolean) => void.
//
// React 19 note: use explicit ReactNode types.
//
// v0.13.0 (quota visibility): ModelQuotaBadge, useQuotaStatus,
// onQuota SSE payload.
//
// Active / inactive slider marks (v0.13.x): RangeMark { value, active }.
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
//   - Prev / next navigation walks the matches in document order.
//   - A SearchMatchBar is rendered to the LEFT of the ChatNavRail
//     inside a shared fixed flex container. It is only rendered when
//     the rail is visible AND the current query yields at least one
//     match.
//   - Navigating to a match inside a collapsed card force-expands
//     that card (via searchForceExpandedId, independent of the user's
//     own expandedIds). Moving away collapses the previous
//     force-expanded card automatically.
//   - While the search is active (query non-empty), the CSS-grid
//     expansion transition on IdeaCard is disabled, so scrollIntoView
//     always targets the final layout.
//   - The collapsed IdeaCard header shows a colored "N matches" badge
//     when it contains hidden matches.
//   - The old "No messages match your search" placeholder is gone: the
//     search no longer hides messages. A placeholder is still shown
//     when the FilterSidebar hides every message.
//   - The filter header icon is disabled while the session is empty.
//
// Search effect ordering (fix for the "Cannot access 'visibleRows'
// before initialization" crash):
//   - Effect 1 (reset on query change) is declared early: it does not
//     reference visibleRows.
//   - Effects 2, 3 and 4 (match counting, current-class application
//     and deferred scroll) are declared AFTER the visibleRows memo
//     they depend on is computed.
//
// Scroll-to-bottom visibility guard:
//   - The FAB must not appear when the feed cannot scroll (empty
//     session, everything filtered out, or short content). We track
//     feed overflow via a layout effect plus ResizeObserver.
//
// v0.15.1 (dynamic OpenRouter whitelist):
//   - The model selector is populated from getAllModels() (the merged
//     static + dynamic registry) instead of directly from
//     AVAILABLE_MODELS.
//   - useOpenRouterModels() runs once on mount.
//   - AVAILABLE_MODELS is still imported for the initial selectedModel
//     value.
//
// v0.15.2 (quota sync on early abort):
//   - The backend emits the SSE quota payload as the FIRST event, so
//     under normal conditions the badge updates as soon as the request
//     is accepted.
//   - runStreamToMessage tracks a per-request quotaReceived flag. If
//     no quota payload ever arrives, the finally block calls
//     refreshQuota() from useQuotaStatus.
//
// v0.16.2 (layout & state-lifting clean-up):
//   - Container maxWidth="md" was removed; the chat layout now fills
//     the available width (the wide-screen counterpart of the fixed
//     NavRail). Padding is preserved for readability.
//   - The duplicate "AI Project Architect" heading was removed: the
//     brand lives only in GlobalNavBar.
//   - The "Your data is stored only in this browser tab" note keeps its
//     position below the input but drops the outlined border and uses
//     the standard variant with reduced font size.
//   - messages / isStreaming / promptSettings / preferenceProfile are
//     props (see AppShell). Local shadows of these values were removed
//     so the shell and the page can never disagree.
//
// v0.16.3 (fullscreen & centering):
//   - Replaced MUI Container with a full-width Box to ensure the chat
//     layout truly takes 100% of the available screen space.
//   - Centered the privacy note text using justifyContent: 'center'.
//
// v0.16.4 (chat width constraint & external scrollbar):
//   - Chat area is now centered and constrained to a max width of 800px.
//     This applies to the header, the feed, and the input area.
//   - The scrollbar was moved outside the chat area. The actual scrolling
//     happens on the outermost Box, which spans 100% width. Inside it, a
//     centered Box (maxWidth 800px) wraps the visible bordered Paper.
//     This places the scrollbar at the far right edge of the screen,
//     acting like a page scrollbar, exactly as requested.
//
// v0.16.5 (Layout restructure):
//   - Left Sidebar introduced (Marker 3 & 4).
//   - Search, Clear History, Expand All moved to top-left.
//   - Compare toggle (Icon), Quota Badges, Model Selects moved to bottom-left.
//   - Model Select width constrained to 290px with truncation & tooltip.
//   - Top toolbar now only contains Filter, Mermaid, Export, Import, Tune, Stop.
//
// v0.16.6 (Layout centering & scrollbar fix):
//   - Added a fixed 320px right spacer inside the scroll container to
//     balance the left sidebar. This perfectly centers the chat area
//     on the screen (Marker 1).
//   - The scrollbar is now pushed to the far right edge of the screen
//     by using flexible spacers around the central 900px content
//     and placing the fixed right spacer inside the scroll container.
//     This makes it act like a page scrollbar (Marker 2).
//   - The Quota badge in the left sidebar is explicitly aligned to
//     the left edge (Marker 3).
//
// v0.16.7 (Layout refinement: Input fixed & no horizontal scroll):
//   - The input area and privacy note are placed in the same central
//     layout column as the feed but strictly outside the scrolling
//     container (Marker 1). This keeps them fixed at the bottom.
//   - The scrolling container is now explicitly constrained with
//     overflowX: 'hidden' to eliminate horizontal scrollbars and
//     scrollbar intersection artifacts (Marker 2). Added scrollbarGutter
//     for layout stability.
//
// v0.16.8 (Layout alignment fix):
//   - Left Sidebar moved out of the Main Layout to be a direct sibling
//     of the Right Area. This allows the Top Toolbar and Input Area to
//     span the same width context as the Feed Area.
//   - The flex spacers `[flex: 1] [maxWidth: 900px] [flex: 1] [320px spacer]`
//     are now consistently applied to the Top Toolbar, Feed Area, and
//     Input Area, ensuring they all perfectly center and align with
//     the chat area on screen (Marker 1).
//
// v0.16.9: Toolbar actions (Filter, Mermaid, Export, Import, Tune) were
// moved to GlobalNavBar. The states required by those actions (filters,
// selection mode, dialogs, etc.) were lifted to AppShell and are now
// passed as props. The Top Toolbar is removed.
//
// v0.17.0 (Centering fix & visual edges):
//   - Added scrollbarGutter: 'stable both-edges' to the feed area to
//     prevent the scrollbar from shifting the chat block left.
//   - Removed px: 2 from the left sidebar container and moved it to inner
//     elements, ensuring the left sidebar block and the right spacer have
//     perfectly identical visual widths (Marker 1).
//
// v0.17.1 (Symmetric centering & left sidebar alignment):
//   - Restructured the Feed Area and Input Area so that the central
//     content (maxWidth: 900) is wrapped in a single parent Box which
//     is centered via flex spacers. The scrollbar is applied to this
//     single parent, ensuring the Feed and Input areas share the exact
//     same width and centering.
//   - Left sidebar now uses exact symmetric padding (px: 2 on the
//     container) to perfectly match the visual weight of the right
//     spacer (Marker 1).
//   - Adjusted paddingBottom of the left sidebar (pb: 3) and the Input
//     Area (pb: 2, pt: 1) so the model selector aligns horizontally
//     with the chat input (Marker 2).
//
// v0.17.2 (Flexbox overflow fix & perfect centering):
//   - Removed flexShrink: 0 from the central chat block (maxWidth: 900).
//     Previously, on narrower screens, the central block refused to
//     shrink, pushing the 320px right spacer off-screen and causing
//     the chat to appear shifted right.
//   - Wrapped the central chat content in a flex: 1 container with
//     justifyContent: 'center'. This allows the chat to shrink
//     gracefully while remaining perfectly centered in the available
//     space.
//   - Removed px: 2 from the outer left sidebar container and applied
//     it to inner blocks, ensuring its absolute width (320px) matches
//     the right spacer perfectly, eliminating visual asymmetry.
//
// v0.17.3 (Layout tweaks):
//   - ScrollToBottomButton moved left (right 24 -> 64) and down closer
//     to the input (mb 2 -> 0.5).
//   - Left sidebar and both matching right spacers widened from 320 to
//     360 to give the search box and model selects more horizontal room.
//   - Model select maxWidth raised from 290 to 320.
//   - Reduced vertical gap between ChatInput and the privacy note
//     (Alert mt from 1 to 0.5) and below the note (input area pb from
//     2 to 1).
//   - Left sidebar pb reduced from 6 to 4.5 to keep the model selector
//     aligned with ChatInput after the input area became 12px shorter.
//
// v0.17.4 (Dropdown positioning & privacy icon tweak):
//   - The privacy warning icon (LockOutlinedIcon) reduced to 0.8rem
//     and vertically centered against the message text via root
//     alignItems: 'center' on the Alert. The icon wrapper keeps
//     alignItems: 'center' to center the SVG within the wrapper.
//   - All three model Select dropdowns now open diagonally down-right
//     from their trigger (anchorOrigin: bottom-right,
//     transformOrigin: top-left), so the menu never covers the parent
//     Select. MenuProps is used because it is accepted by Select in
//     all MUI versions.
//
// v0.17.5 (Inline streaming stop):
//   - ChatInput now owns the streaming stop control: while isStreaming
//     is true, the send slot renders a red stop IconButton instead of
//     the send IconButton. onStop is provided by ChatPage and simply
//     aborts the active controller. The stop button in GlobalNavBar
//     is removed; isStreaming continues to drive the disabled state
//     of the remaining toolbar actions.
//   - handleStopStreaming is a small useCallback around
//     abortControllerRef.current?.abort(). It is only wired to
//     ChatInput; all other send flows are unchanged.
//
// v0.17.6 (Nav rail windowing & hidden-match badges):
//   - When the total anchor count exceeds RAIL_WINDOW_SIZE (9), the
//     rail renders a sliding window of 9 anchors centered on the
//     active marker (with deficit overflow when the active is near
//     an edge). Above and below the marker list the rail renders
//     compact up / down arrows that slide the window by up to
//     RAIL_SCROLL_STEP (5) anchors per click. Arrow buttons are
//     disabled when there are no hidden anchors on their side.
//   - The window auto-recenters whenever the active anchor exits the
//     current window (scroll, click on a marker, session change).
//     Manual arrow navigation does NOT trigger re-centering because
//     the active anchor does not change - this lets the user browse
//     hidden markers without the window snapping back.
//   - SearchMatchBar mirrors the arrow rows and renders an aggregate
//     match count for the hidden anchors on the corresponding side,
//     so the user sees "how many matches are off-screen" at a glance.
//   - All changes are additive. The non-windowed behavior (<= 9
//     anchors) is byte-for-byte identical to v0.17.5. No new npm
//     dependencies, env vars, storage keys or backend changes.
//
// v0.17.10 (Responsive side-column priority):
//   - The left sidebar and matching right spacers share a viewport-based
//     width that decreases from 320px to 200px while the central chat and
//     input remain at 900px.
//   - Below 1300px, the side regions are hidden so the central layout can
//     use the available width without being compressed by fixed side areas.
//   - Feed and input retain matching column geometry at every breakpoint.
//
// v0.17.11 (Expandable central content):
//   - Side columns and matching right spacers retain a 320px maximum width.
//   - The feed and input columns expand into the available space beyond 900px.
//   - Markdown answers and structured plan cards fill the expanded message area.
//   - User message bubbles retain their existing responsive width limits.

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { Dispatch, ReactNode, SetStateAction, RefObject } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  FormControl,
  IconButton,
  InputLabel,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Menu,
  MenuItem,
  Paper,
  Popover,
  Select,
  Slider,
  Tooltip,
  Typography,
} from '@mui/material';
import type { SelectChangeEvent } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CallSplitIcon from '@mui/icons-material/CallSplit';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import UnfoldLessIcon from '@mui/icons-material/UnfoldLess';
import UnfoldMoreIcon from '@mui/icons-material/UnfoldMore';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import PauseCircleOutlineOutlinedIcon from '@mui/icons-material/PauseCircleOutlineOutlined';
import PlayCircleOutlineOutlinedIcon from '@mui/icons-material/PlayCircleOutlineOutlined';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import KeyboardArrowLeftRoundedIcon from '@mui/icons-material/KeyboardArrowLeftRounded';
import KeyboardArrowRightRoundedIcon from '@mui/icons-material/KeyboardArrowRightRounded';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import ChatInput from '../components/chat/ChatInput';
import ChatNavRail from '../components/chat/ChatNavRail';
import ExportMenu from '../components/chat/ExportMenu';
import FilterSidebar from '../components/chat/FilterSidebar';
import {
  ComparePairRow,
  SingleMessageRow,
} from '../components/chat/MessageRows';
import MermaidViewerDialog from '../components/chat/MermaidViewerDialog';
import ModelProviderIcon from '../components/chat/ModelProviderIcon';
import ModelQuotaBadge from '../components/chat/ModelQuotaBadge';
import type { ModelQuotaEntry } from '../components/chat/ModelQuotaBadge';
import type { RangeMark } from '../components/chat/RangeFilterControl';
import ScrollToBottomButton from '../components/chat/ScrollToBottomButton';
import SearchInput from '../components/chat/SearchInput';
import SearchMatchBar from '../components/chat/SearchMatchBar';
import SystemPromptViewer from '../components/chat/SystemPromptViewer';
import ErrorSnackbar from '../components/common/ErrorSnackbar';
import SuccessSnackbar from '../components/common/SuccessSnackbar';
import LanguageSwitcher from '../components/common/LanguageSwitcher';
import { useLanguage } from '../context/LanguageContext';
import { useScrolledUp } from '../hooks/useScrolledUp';
import { useScrollSpy } from '../hooks/useScrollSpy';
import { useQuotaStatus } from '../hooks/useQuotaStatus';
import { useOpenRouterModels } from '../hooks/useOpenRouterModels';
import { useExpandedLabelWidth } from '../hooks/useExpandedLabelWidth';
import { translations } from '../translations';
import { streamChat } from '../services/api';
import type { QuotaPayload } from '../services/api';
import type {
  ChatApiMessage,
  MessageFeedback,
  MessageMetrics,
  ProjectPlan,
  ProjectResponse,
  TokenUsage,
  UIMessage,
} from '../types/chat';
import { anchorDomId, buildNavAnchors } from '../utils/chatNavigation';
import { copyToClipboard } from '../utils/clipboard';
import { planToMermaid } from '../utils/exportFormats';
import { getAllModels, getModelProvider } from '../utils/modelRegistry';
import { parseProjectResponse } from '../utils/parseProjectPlan';
import { clearHistory } from '../utils/sessionStorage';
import type { PromptSettings } from '../utils/promptStorage';
import type { BackgroundAnimationSettings } from '../utils/backgroundAnimation';
import {
  loadLeftToolbarExpanded,
  saveLeftToolbarExpanded,
} from '../utils/leftToolbarStorage';
import { formatPreferenceBlock } from '../utils/preferences';
import type { PreferenceProfile } from '../utils/preferences';
import {
  DEFAULT_FILTERS,
  computeConversationTurns,
  computeVisibleTurnIds,
  isFiltersActive,
  mapMessagesToTurns,
} from '../utils/chatFilters';
import type { ChatFilters, ParsedMessageKind } from '../utils/chatFilters';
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
import { GLASS_SURFACE_OPACITY, glassBackdropSx } from '../styles/glass';

const COLLAPSE_SCROLL_DELAY_MS = 1000;
// Keep the final message and its actions clear of the fixed chat input.
const FEED_INPUT_GAP_PX = 24;
// Keep the input overlay from intercepting pointer events on the scrollbar.
const FEED_SCROLLBAR_WIDTH_PX = 12;

// Nav rail windowing (v0.17.6). When the full anchor list exceeds
// RAIL_WINDOW_SIZE, only a sliding window of RAIL_WINDOW_SIZE anchors
// is rendered, centered on the active anchor. Arrows slide the window
// by up to RAIL_SCROLL_STEP anchors. RAIL_ACTIVE_RADIUS is the number
// of anchors shown on each side of the active one before the window
// has to recenter.
const RAIL_WINDOW_SIZE = 9;
const RAIL_ACTIVE_RADIUS = 4;
const RAIL_SCROLL_STEP = 5;

interface TurnInfo {
  userId: string | null;
  assistantIds: string[];
}

interface ChatPageProps {
  messages: UIMessage[];
  setMessages: Dispatch<SetStateAction<UIMessage[]>>;
  isStreaming: boolean;
  setIsStreaming: Dispatch<SetStateAction<boolean>>;
  promptSettings: PromptSettings;
  onApplyPrompt: (prompt: string, templateId: string) => void;
  preferenceProfile: PreferenceProfile;
  backgroundAnimationSettings: BackgroundAnimationSettings;
  onBackgroundAnimationSettingsChange: (
    updates: Partial<BackgroundAnimationSettings>,
  ) => void;
  onResetBackgroundAnimationSettings: () => void;

  // Lifted UI state
  errorMessage: string;
  setErrorMessage: Dispatch<SetStateAction<string>>;
  successMessage: string;
  setSuccessMessage: Dispatch<SetStateAction<string>>;
  selectedModel: string;
  setSelectedModel: Dispatch<SetStateAction<string>>;
  filters: ChatFilters;
  setFilters: Dispatch<SetStateAction<ChatFilters>>;
  isFilterSidebarOpen: boolean;
  setIsFilterSidebarOpen: Dispatch<SetStateAction<boolean>>;
  isPromptDialogOpen: boolean;
  setIsPromptDialogOpen: Dispatch<SetStateAction<boolean>>;
  isMermaidDialogOpen: boolean;
  setIsMermaidDialogOpen: Dispatch<SetStateAction<boolean>>;
  selectionMode: boolean;
  setSelectionMode: Dispatch<SetStateAction<boolean>>;
  selectedMessageIds: Set<string>;
  setSelectedMessageIds: Dispatch<SetStateAction<Set<string>>>;
  pendingImport: ImportResult | null;
  setPendingImport: Dispatch<SetStateAction<ImportResult | null>>;
  importId: number;
  abortControllerRef: RefObject<AbortController | null>;

  onConfirmImport: () => void;
  onCancelImport: () => void;
}

function ChatPage({
  messages,
  setMessages,
  isStreaming,
  setIsStreaming,
  promptSettings,
  onApplyPrompt,
  preferenceProfile,
  backgroundAnimationSettings,
  onBackgroundAnimationSettingsChange,
  onResetBackgroundAnimationSettings,
  errorMessage,
  setErrorMessage,
  successMessage,
  setSuccessMessage,
  selectedModel,
  setSelectedModel,
  filters,
  setFilters,
  isFilterSidebarOpen,
  setIsFilterSidebarOpen,
  isPromptDialogOpen,
  setIsPromptDialogOpen,
  isMermaidDialogOpen,
  setIsMermaidDialogOpen,
  selectionMode,
  setSelectionMode,
  selectedMessageIds,
  setSelectedMessageIds,
  pendingImport,
  setPendingImport: _setPendingImport, // Kept for the existing prop contract.
  importId,
  abortControllerRef,
  onConfirmImport,
  onCancelImport,
}: ChatPageProps) {
  const { t } = useLanguage();
  const [isPrivacyNoticeVisible, setIsPrivacyNoticeVisible] = useState(true);
  const [mobileMenuAnchorEl, setMobileMenuAnchorEl] = useState<HTMLElement | null>(
    null,
  );
  const [isMobileModelsVisible, setIsMobileModelsVisible] = useState(false);
  const [isMobileOperationsVisible, setIsMobileOperationsVisible] =
    useState(false);
  const [isMobileLanguageVisible, setIsMobileLanguageVisible] =
    useState(false);
  const isMobileMenuOpen = Boolean(mobileMenuAnchorEl);
  const hasVisibleMobilePanels =
    isMobileModelsVisible ||
    isMobileOperationsVisible ||
    isMobileLanguageVisible;

  const handleToggleMobilePanel = (
    panel: 'models' | 'operations' | 'language',
  ): void => {
    if (panel === 'models') {
      setIsMobileModelsVisible((visible) => !visible);
    } else if (panel === 'operations') {
      setIsMobileOperationsVisible((visible) => !visible);
    } else {
      setIsMobileLanguageVisible((visible) => !visible);
    }
    setMobileMenuAnchorEl(null);
  };

  const [selectedMermaidCode, setSelectedMermaidCode] = useState<string | null>(
    null,
  );
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [horizontalExpandedIds, setHorizontalExpandedIds] = useState<Set<string>>(
    new Set(),
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [isLeftToolbarExpanded, setIsLeftToolbarExpanded] = useState(
    loadLeftToolbarExpanded,
  );
  const [backgroundAnimationSettingsAnchorEl, setBackgroundAnimationSettingsAnchorEl] =
    useState<HTMLElement | null>(null);

  const handleHideMobilePanels = (): void => {
    setIsMobileModelsVisible(false);
    setIsMobileOperationsVisible(false);
    setIsMobileLanguageVisible(false);
    setMobileMenuAnchorEl(null);
    setBackgroundAnimationSettingsAnchorEl(null);
  };
  const [isClearDialogOpen, setIsClearDialogOpen] = useState(false);
  const [compareMode, setCompareMode] = useState(false);
  const [compareModelA, setCompareModelA] = useState<string>(
    DEFAULT_COMPARE_MODEL_A,
  );
  const [compareModelB, setCompareModelB] = useState<string>(
    DEFAULT_COMPARE_MODEL_B,
  );
  const [diffModePairs, setDiffModePairs] = useState<Set<string>>(new Set());

  const handleToggleLeftToolbar = (): void => {
    const nextExpanded = !isLeftToolbarExpanded;
    if (!nextExpanded) {
      setBackgroundAnimationSettingsAnchorEl(null);
    }
    setIsLeftToolbarExpanded(nextExpanded);
    saveLeftToolbarExpanded(nextExpanded);
  };

  // Sliding window start for the navigation rail (v0.17.6). Only
  // meaningful when windowing is active (total anchors > RAIL_WINDOW_SIZE).
  const [railWindowStart, setRailWindowStart] = useState(0);

  const [feedHasOverflow, setFeedHasOverflow] = useState(false);
  const [inputAreaHeight, setInputAreaHeight] = useState(0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const inputAreaRef = useRef<HTMLDivElement>(null);
  const feedContentRef = useRef<HTMLDivElement>(null);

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

  const { quota, refresh: refreshQuota, applyStreamQuota } = useQuotaStatus();

  useOpenRouterModels();

  const parseCacheRef = useRef<
    Map<string, { content: string; parsed: ProjectResponse | null }>
  >(new Map());

  const prevStreamingIdsRef = useRef<Set<string>>(new Set());

  const pendingScrollToBottomRef = useRef(true);

  const pendingCollapseScrollCancelRef = useRef<(() => void) | null>(null);

  const isScrolledUp = useScrolledUp(scrollContainerRef);

  // The feed intentionally extends behind the input row. Measure that row
  // so the scroll range includes enough trailing space to keep the final
  // message above the input at maximum scroll.
  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    const inputArea = inputAreaRef.current;

    if (!container || !inputArea) {
      return;
    }

    const updateBottomClearance = (): void => {
      const overlayHeight = inputArea.getBoundingClientRect().height;
      setInputAreaHeight((previous) =>
        Math.abs(previous - overlayHeight) < 1 ? previous : overlayHeight,
      );

      container.style.setProperty(
        '--feed-bottom-clearance',
        `${overlayHeight}px`,
      );
      setFeedHasOverflow(
        container.scrollHeight > container.clientHeight + 4,
      );
    };

    updateBottomClearance();

    const observer = new ResizeObserver(updateBottomClearance);
    observer.observe(inputArea);

    return () => {
      observer.disconnect();
      container.style.removeProperty('--feed-bottom-clearance');
    };
  }, []);

  // Reset local UI state on new import
  useEffect(() => {
    if (importId === 0) return;
    setExpandedIds(new Set());
    setHorizontalExpandedIds(new Set());
    setSearchQuery('');
    setSearchForceExpandedId(null);
    setCurrentMatchIndex(0);
    setTotalMatches(0);
    setMatchCountByMessage(new Map());
    setDiffModePairs(new Set());
    pendingScrollToBottomRef.current = true;
  }, [importId]);

  useEffect(() => {
    return () => {
      if (pendingCollapseScrollCancelRef.current) {
        pendingCollapseScrollCancelRef.current();
        pendingCollapseScrollCancelRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    setSearchForceExpandedId(null);
    setCurrentMatchIndex(0);
    pendingScrollToMatchRef.current = false;
  }, [searchQuery]);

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

      const userExpanded =
        expandedIds.has(messageId) || horizontalExpandedIds.has(messageId);
      if (!userExpanded) {
        setSearchForceExpandedId(messageId);
      } else if (
        searchForceExpandedId !== null &&
        searchForceExpandedId !== messageId
      ) {
        setSearchForceExpandedId(null);
      }

      pendingScrollToMatchRef.current = true;
    },
    [totalMatches, expandedIds, horizontalExpandedIds, searchForceExpandedId],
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

  const handleModelChange = useCallback(
    (event: SelectChangeEvent<string>): void => {
      setSelectedModel(event.target.value);
    },
    [setSelectedModel],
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
    setHorizontalExpandedIds(new Set());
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
  }, [
    setMessages,
    setSelectionMode,
    setSelectedMessageIds,
    setFilters,
    setIsFilterSidebarOpen,
  ]);

  const handleClosePromptDialog = useCallback((): void => {
    setIsPromptDialogOpen(false);
  }, [setIsPromptDialogOpen]);

  const handleCloseMermaidDialog = useCallback((): void => {
    setSelectedMermaidCode(null);
    setIsMermaidDialogOpen(false);
  }, [setIsMermaidDialogOpen]);

  const handleOpenMermaidDialogForPlan = useCallback(
    (plan: ProjectPlan): void => {
      setSelectedMermaidCode(planToMermaid(plan));
      setIsMermaidDialogOpen(true);
    },
    [setIsMermaidDialogOpen],
  );

  const systemPrompt = promptSettings.prompt;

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

  const handleCloseFilters = useCallback((): void => {
    setIsFilterSidebarOpen(false);
  }, [setIsFilterSidebarOpen]);

  const handleFiltersChange = useCallback(
    (next: ChatFilters): void => {
      setFilters(next);
    },
    [setFilters],
  );

  const handleDeleteMessage = useCallback(
    (id: string): void => {
      setMessages((prev) => prev.filter((m) => m.id !== id));
      setExpandedIds((prev) => {
        if (!prev.has(id)) {
          return prev;
        }
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      setHorizontalExpandedIds((prev) => {
        if (!prev.has(id)) {
          return prev;
        }
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    },
    [setMessages],
  );

  const handleScrollToBottom = useCallback((): void => {
    const container = scrollContainerRef.current;
    if (!container) {
      return;
    }
    container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
  }, []);

  // Aborts whatever request is currently in flight. The stop control
  // used to live in GlobalNavBar; it now lives inside ChatInput and
  // calls back through this handler. The behaviour is identical: the
  // AbortController reference is owned by AppShell, so aborting here
  // cancels the same in-flight request(s).
  const handleStopStreaming = useCallback((): void => {
    abortControllerRef.current?.abort();
  }, [abortControllerRef]);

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
        setSuccessMessage(t('notifications.copied'));
      } else {
        setErrorMessage(t('notifications.copyFailed'));
      }
    },
    [messages, setSuccessMessage, setErrorMessage, t],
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
    [setMessages],
  );

  const handleEnterSelectionMode = useCallback(
    (preSelectedIds: string[]): void => {
      setSelectedMessageIds(new Set(preSelectedIds));
      setSelectionMode(true);
    },
    [setSelectedMessageIds, setSelectionMode],
  );

  const handleExitSelectionMode = useCallback((): void => {
    setSelectionMode(false);
    setSelectedMessageIds(new Set());
  }, [setSelectionMode, setSelectedMessageIds]);

  const handleToggleSelected = useCallback(
    (id: string): void => {
      setSelectedMessageIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) {
          next.delete(id);
        } else {
          next.add(id);
        }
        return next;
      });
    },
    [setSelectedMessageIds],
  );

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

  const handleExported = useCallback(
    (filename: string): void => {
      setSuccessMessage(t('notifications.savedAs', { filename }));
    },
    [setSuccessMessage, t],
  );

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
      let quotaReceived = false;

      try {
        await streamChat({
          messages: conversation,
          model,
          signal,
          t,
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
          err instanceof Error ? err.message : t('errors.unexpectedError');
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

        if (!quotaReceived) {
          refreshQuota();
        }
      }
    },
    [applyStreamQuota, refreshQuota, setMessages, setErrorMessage, t],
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
      setIsStreaming,
      setMessages,
      setFilters,
      setIsFilterSidebarOpen,
      abortControllerRef,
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
    planIds.length > 0 &&
    planIds.every(
      (id) => expandedIds.has(id) || horizontalExpandedIds.has(id),
    );

  const clearHistoryLabel = t('chat.clearHistory');
  const expandCollapseLabel = allPlansExpanded
    ? t('chat.collapseAll')
    : t('chat.expandAll');
  const backgroundAnimationLabel = backgroundAnimationSettings.enabled
    ? t('background.disable')
    : t('background.enable');
  const {
    containerRef: clearHistoryContainerRef,
    measurementRef: clearHistoryMeasurementRef,
    referenceRef: clearHistoryReferenceRef,
  } = useExpandedLabelWidth(
    clearHistoryLabel,
    translations.en.chat.clearHistory,
    164,
  );
  const {
    containerRef: expandCollapseContainerRef,
    measurementRef: expandCollapseMeasurementRef,
    referenceRef: expandCollapseReferenceRef,
  } = useExpandedLabelWidth(
    expandCollapseLabel,
    allPlansExpanded
      ? translations.en.chat.collapseAll
      : translations.en.chat.expandAll,
    138,
    planIds.length > 0,
  );
  const {
    containerRef: backgroundAnimationContainerRef,
    measurementRef: backgroundAnimationMeasurementRef,
    referenceRef: backgroundAnimationReferenceRef,
  } = useExpandedLabelWidth(
    backgroundAnimationLabel,
    backgroundAnimationSettings.enabled
      ? translations.en.background.disable
      : translations.en.background.enable,
    204,
  );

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

  const handleToggleCard = useCallback(
    (id: string, mode: 'vertical' | 'horizontal' = 'vertical'): void => {
      const modeIsActive =
        mode === 'horizontal'
          ? horizontalExpandedIds.has(id)
          : expandedIds.has(id);

      if (pendingCollapseScrollCancelRef.current) {
        pendingCollapseScrollCancelRef.current();
        pendingCollapseScrollCancelRef.current = null;
      }

      if (mode === 'horizontal') {
        setHorizontalExpandedIds((prev) => {
          const next = new Set(prev);
          if (next.has(id)) {
            next.delete(id);
          } else {
            next.add(id);
          }
          return next;
        });
        setExpandedIds((prev) => {
          if (!prev.has(id)) {
            return prev;
          }
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      } else {
        setExpandedIds((prev) => {
          const next = new Set(prev);
          if (next.has(id)) {
            next.delete(id);
          } else {
            next.add(id);
          }
          return next;
        });
        setHorizontalExpandedIds((prev) => {
          if (!prev.has(id)) {
            return prev;
          }
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      }

      // Switching modes keeps the card open. Only the active mode button collapses it.
      if (!modeIsActive) {
        return;
      }

      if (searchForceExpandedId === id) {
        return;
      }

      if (lastRowMessageIds.has(id)) {
        return;
      }

      const container = scrollContainerRef.current;
      if (!container) {
        return;
      }

      const summaryEl = container.querySelector<HTMLElement>(
        `[data-summary-id="${id}"]`,
      );
      if (!summaryEl) {
        return;
      }

      const summaryRect = summaryEl.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      const scrollPaddingTop =
        Number.parseFloat(
          window
            .getComputedStyle(container)
            .getPropertyValue('scroll-padding-top'),
        ) || 0;
      const visibleTop = containerRect.top + scrollPaddingTop;
      const summaryVisible =
        summaryRect.bottom > visibleTop &&
        summaryRect.top < containerRect.bottom;
      if (summaryVisible) {
        return;
      }

      const anchorMessageId = resolveRowAnchorId(id);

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
    },
    [
      expandedIds,
      horizontalExpandedIds,
      lastRowMessageIds,
      resolveRowAnchorId,
      searchForceExpandedId,
      searchQuery,
    ],
  );

  const handleToggleAll = useCallback((): void => {
    const everyExpanded =
      planIds.length > 0 &&
      planIds.every(
        (id) => expandedIds.has(id) || horizontalExpandedIds.has(id),
      );

    setExpandedIds(everyExpanded ? new Set() : new Set(planIds));
    setHorizontalExpandedIds(new Set());
  }, [planIds, expandedIds, horizontalExpandedIds]);

  const conversationTurns = useMemo(() => {
    const parsedKinds = new Map<string, ParsedMessageKind>();
    for (const entry of renderedMessages) {
      parsedKinds.set(entry.message.id, entry.parsed?.kind ?? null);
    }
    return computeConversationTurns(messages, parsedKinds);
  }, [messages, renderedMessages]);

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

  const visibleRows = useMemo(() => {
    let rows = renderedRows;
    if (visibleMessageIds !== null) {
      rows = rows.filter((row) =>
        row.sides.every((side) => visibleMessageIds.has(side.message.id)),
      );
    }
    return rows;
  }, [renderedRows, visibleMessageIds]);

  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    const feedContent = feedContentRef.current;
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
    if (feedContent) {
      observer.observe(feedContent);
    }
    return () => {
      observer.disconnect();
    };
  }, [messages, visibleRows]);

  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    // Keep this DOM-to-state synchronization idempotent. The effect can run
    // after layout changes caused by the search results themselves, so it
    // must not publish fresh state snapshots when the values are unchanged.
    if (!container || !searchQuery.trim()) {
      setTotalMatches((previous) => (previous === 0 ? previous : 0));
      setMatchCountByMessage((previous) =>
        previous.size === 0 ? previous : new Map<string, number>(),
      );
      setCurrentMatchIndex((previous) => (previous === 0 ? previous : 0));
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

    setTotalMatches((previous) =>
      previous === marks.length ? previous : marks.length,
    );
    setMatchCountByMessage((previous) => {
      if (previous.size !== byMessage.size) {
        return byMessage;
      }
      for (const [messageId, count] of byMessage) {
        if (previous.get(messageId) !== count) {
          return byMessage;
        }
      }
      return previous;
    });
    setCurrentMatchIndex((previous) => {
      const next = Math.min(previous, Math.max(0, marks.length - 1));
      return previous === next ? previous : next;
    });
  }, [visibleRows, searchQuery]);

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
      setIsStreaming,
      setMessages,
      abortControllerRef,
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
    [
      messages,
      systemPrompt,
      selectedModel,
      preferenceBlock,
      runStreamToMessage,
      setIsStreaming,
      setMessages,
      abortControllerRef,
    ],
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
      setIsStreaming,
      setMessages,
      abortControllerRef,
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

  // --- Nav rail windowing (v0.17.6) -------------------------------------
  // Number of anchors currently in the anchor list. When it exceeds
  // RAIL_WINDOW_SIZE the rail switches into windowed mode: only a
  // sliding window of RAIL_WINDOW_SIZE anchors is rendered, plus up
  // and down arrows above and below the marker list.
  const activeAnchorIdx = useMemo(() => {
    if (activeAnchorId === null) {
      return -1;
    }
    return navAnchors.findIndex((anchor) => anchor.id === activeAnchorId);
  }, [activeAnchorId, navAnchors]);

  const totalAnchors = navAnchors.length;
  const isRailWindowed = totalAnchors > RAIL_WINDOW_SIZE;
  const maxRailWindowStart = Math.max(0, totalAnchors - RAIL_WINDOW_SIZE);

  // Recenter the window on the active anchor whenever the active exits
  // the currently visible slice. Manual arrow navigation does not
  // change the active anchor, so this effect does NOT fire on manual
  // window slides (railWindowStart is not in the deps). The user can
  // therefore browse hidden anchors until the feed itself is scrolled.
  useLayoutEffect(() => {
    setRailWindowStart((prev) => {
      const clamped = Math.min(prev, maxRailWindowStart);
      if (activeAnchorIdx < 0) {
        return clamped;
      }
      if (!isRailWindowed) {
        return 0;
      }
      if (
        activeAnchorIdx < clamped ||
        activeAnchorIdx >= clamped + RAIL_WINDOW_SIZE
      ) {
        return Math.max(
          0,
          Math.min(
            activeAnchorIdx - RAIL_ACTIVE_RADIUS,
            maxRailWindowStart,
          ),
        );
      }
      return clamped;
    });
  }, [activeAnchorIdx, isRailWindowed, maxRailWindowStart]);

  const effectiveRailWindowStart = Math.min(
    railWindowStart,
    maxRailWindowStart,
  );

  // When the rail is not windowed, return the original navAnchors
  // reference (not a slice) so memoized children keep skipping
  // re-renders. When windowed, return a fresh slice for the current
  // window.
  const visibleAnchors = useMemo(() => {
    if (!isRailWindowed) {
      return navAnchors;
    }
    return navAnchors.slice(
      effectiveRailWindowStart,
      effectiveRailWindowStart + RAIL_WINDOW_SIZE,
    );
  }, [navAnchors, isRailWindowed, effectiveRailWindowStart]);

  const hasHiddenAbove = isRailWindowed && effectiveRailWindowStart > 0;
  const hasHiddenBelow =
    isRailWindowed &&
    effectiveRailWindowStart + RAIL_WINDOW_SIZE < totalAnchors;

  const handleRailScrollUp = useCallback((): void => {
    setRailWindowStart((prev) =>
      Math.max(
        0,
        Math.min(prev, maxRailWindowStart) - RAIL_SCROLL_STEP,
      ),
    );
  }, [maxRailWindowStart]);

  const handleRailScrollDown = useCallback((): void => {
    setRailWindowStart((prev) =>
      Math.min(
        maxRailWindowStart,
        Math.min(prev, maxRailWindowStart) + RAIL_SCROLL_STEP,
      ),
    );
  }, [maxRailWindowStart]);
  // --- End nav rail windowing -------------------------------------------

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

  // Sum of matches on hidden anchors above / below the current
  // window. Recomputed when the visible slice, the match map, or the
  // anchor list changes, so the aggregate badge stays in sync as the
  // user slides the rail or edits the search query.
  const hiddenAboveMatchCount = useMemo(() => {
    if (!isRailWindowed) {
      return 0;
    }
    let total = 0;
    for (let i = 0; i < effectiveRailWindowStart; i += 1) {
      total += matchCountByAnchor.get(navAnchors[i].id) ?? 0;
    }
    return total;
  }, [
    isRailWindowed,
    effectiveRailWindowStart,
    navAnchors,
    matchCountByAnchor,
  ]);

  const hiddenBelowMatchCount = useMemo(() => {
    if (!isRailWindowed) {
      return 0;
    }
    const startIdx = effectiveRailWindowStart + RAIL_WINDOW_SIZE;
    let total = 0;
    for (let i = startIdx; i < totalAnchors; i += 1) {
      total += matchCountByAnchor.get(navAnchors[i].id) ?? 0;
    }
    return total;
  }, [
    isRailWindowed,
    effectiveRailWindowStart,
    navAnchors,
    matchCountByAnchor,
    totalAnchors,
  ]);

  const shouldShowMatchBar =
    searchQuery.trim().length > 0 && totalMatches > 0 && navRailVisible;

  // --- End navigation rail -----------------------------------------------

  const canClearHistory = messages.length > 0 && !isStreaming;

  const pendingImportCount = pendingImport?.messages.length ?? 0;
  const pendingImportIsMarkdown = pendingImport?.fidelity === 'markdown';

  const showScrollToBottom =
    isScrolledUp && feedHasOverflow && messages.length > 0;

  const modelOptions = getAllModels();

  // v0.18.18: display provider marks and visually separate dynamic models.
  const renderModelValue = (value: string) => {
    const label = getModelLabel(value);
    return (
      <Tooltip title={label} placement="top" enterDelay={500}>
        <Box
          component="span"
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            minWidth: 0,
            overflow: 'hidden',
            width: '100%',
          }}
        >
          <ModelProviderIcon provider={getModelProvider(value)} />
          <Typography
            variant="body2"
            component="span"
            sx={{
              display: 'block',
              minWidth: 0,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              textAlign: 'left',
            }}
          >
            {label}
          </Typography>
        </Box>
      </Tooltip>
    );
  };

  const renderModelOptions = (): ReactNode[] => {
    const items: ReactNode[] = [];

    modelOptions.forEach((option, index) => {
      const provider = getModelProvider(option.value);
      const isFirstDynamicModel =
        provider === 'openrouter' &&
        (index === 0 ||
          getModelProvider(modelOptions[index - 1].value) !== 'openrouter');

      if (isFirstDynamicModel) {
        items.push(
          <ListSubheader
            key={`dynamic-models-divider-${option.value}`}
            disableSticky
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              px: 2,
              py: 1,
              color: 'rgba(190, 216, 239, 0.7)',
              fontSize: '0.68rem',
              fontWeight: 700,
              letterSpacing: '0.08em',
              lineHeight: 1.2,
              textTransform: 'uppercase',
            }}
          >
            <Divider
              sx={{ flex: 1, borderColor: 'rgba(190, 216, 239, 0.2)' }}
            />
            {t('chat.dynamicModels')}
            <Divider
              sx={{ flex: 1, borderColor: 'rgba(190, 216, 239, 0.2)' }}
            />
          </ListSubheader>,
        );
      }

      items.push(
        <MenuItem key={option.value} value={option.value}>
          <ListItemIcon sx={{ minWidth: 32, color: 'inherit' }}>
            <ModelProviderIcon provider={provider} />
          </ListItemIcon>
          <ListItemText primary={option.label} />
        </MenuItem>,
      );
    });

    return items;
  };

  // Shared menu positioning for the three model Selects. The menu's
  // top-left corner is aligned to the Select's bottom-right corner, so
  // the dropdown opens diagonally down-right and never covers the
  // Select trigger. MUI auto-flips the menu if the chosen diagonal
  // would overflow the viewport.
  const modelSelectSurfaceSx = {
    maxWidth: 290,
    minWidth: 150,
    width: '100%',
    boxSizing: 'border-box',
    '& .MuiInputLabel-root': {
      color: 'rgba(226, 238, 250, 0.76)',
    },
    '& .MuiInputLabel-root.Mui-focused': {
      color: '#b9dcf8',
    },
    '& .MuiOutlinedInput-root': {
      color: '#f5f8fc',
      background:
        `linear-gradient(112deg, rgba(34, 61, 91, ${GLASS_SURFACE_OPACITY}) 0%, rgba(9, 35, 65, ${GLASS_SURFACE_OPACITY}) 100%)`,
      ...glassBackdropSx,
      borderRadius: '16px',
      boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.2)',
      overflow: 'hidden',
      '& .MuiOutlinedInput-notchedOutline': {
        borderColor: 'rgba(151, 190, 226, 0.25)',
      },
      '&:hover .MuiOutlinedInput-notchedOutline': {
        borderColor: 'rgba(191, 220, 244, 0.72)',
      },
      '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
        borderColor: '#91d9f2',
        borderWidth: '1px',
      },
      '&.Mui-disabled': {
        color: 'rgba(230, 239, 249, 0.48)',
      },
    },
  };

  const modelQuotaSurfaceSx = {
    display: 'inline-flex',
    alignItems: 'center',
    width: 'fit-content',
    maxWidth: '100%',
    minWidth: 0,
    boxSizing: 'border-box',
    overflow: 'hidden',
    border: '1px solid rgba(255, 255, 255, 0.2)',
    borderRadius: '80px',
    background:
      `linear-gradient(110deg, rgba(5, 48, 65, ${GLASS_SURFACE_OPACITY}) 0%, rgba(5, 39, 61, ${GLASS_SURFACE_OPACITY}) 100%)`,
    ...glassBackdropSx,
    boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08)',
  };

  const modelSelectMenuProps = {
    anchorOrigin: { vertical: 'bottom', horizontal: 'right' } as const,
    transformOrigin: { vertical: 'top', horizontal: 'left' } as const,
    slotProps: {
      paper: {
        sx: {
          mt: 0.5,
          color: '#f5f8fc',
          border: '1px solid rgba(151, 190, 226, 0.2)',
          borderRadius: '16px',
          background:
            `linear-gradient(112deg, rgba(25, 49, 76, ${GLASS_SURFACE_OPACITY}) 0%, rgba(5, 29, 55, ${GLASS_SURFACE_OPACITY}) 100%)`,
          ...glassBackdropSx,
          boxShadow: [
            '0 8px 24px rgba(0, 10, 26, 0.2)',
            'inset 0 1px 0 rgba(255, 255, 255, 0.08)',
          ].join(', '),
          '& .MuiMenuItem-root': {
            color: '#edf5fc',
          },
          '& .MuiMenuItem-root:hover': {
            backgroundColor: 'rgba(142, 189, 231, 0.14)',
          },
          '& .MuiMenuItem-root.Mui-selected': {
            backgroundColor: 'rgba(111, 166, 217, 0.24)',
          },
          '& .MuiMenuItem-root.Mui-selected:hover': {
            backgroundColor: 'rgba(132, 185, 233, 0.3)',
          },
        },
      },
    },
  };

  return (
    <>
      <Box
        sx={{
          position: 'fixed',
          top: 'calc(var(--global-nav-bar-height, 38px) + 16px)',
          right: 16,
          zIndex: (theme) => theme.zIndex.appBar + 2,
          display: 'none',
          '@media (min-width: 1300px)': { display: 'flex' },
        }}
      >
        <LanguageSwitcher />
      </Box>
      <Box
        sx={{
          position: 'fixed',
          top: 'calc(var(--global-nav-bar-height, 38px) + 12px)',
          right: 12,
          zIndex: (theme) => theme.zIndex.appBar + 3,
          display: 'flex',
          '@media (min-width: 1300px)': { display: 'none' },
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: 0.75,
        }}
      >
        <Tooltip title={t('mobileMenu.open')}>
          <IconButton
            size="small"
            aria-label={t('mobileMenu.open')}
            aria-haspopup="menu"
            aria-expanded={isMobileMenuOpen}
            onClick={(event) => setMobileMenuAnchorEl(event.currentTarget)}
            sx={{
              width: 34,
              height: 34,
              color: '#f5f8fc',
              border: '1px solid rgba(169, 198, 226, 0.25)',
              background: 'rgba(7, 30, 54, 0.72)',
              backdropFilter: 'blur(16px)',
              '&:hover': { background: 'rgba(31, 66, 101, 0.82)' },
            }}
          >
            <MoreVertIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Menu
          anchorEl={mobileMenuAnchorEl}
          open={isMobileMenuOpen}
          onClose={() => setMobileMenuAnchorEl(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          slotProps={{
            paper: {
              sx: {
                minWidth: 220,
                color: '#f5f8fc',
                border: '1px solid rgba(151, 190, 226, 0.24)',
                borderRadius: '12px',
                background: 'rgba(7, 30, 54, 0.94)',
                backdropFilter: 'blur(18px)',
                '& .MuiMenuItem-root': {
                  gap: 1,
                  justifyContent: 'space-between',
                },
              },
            },
          }}
        >
          <MenuItem onClick={() => handleToggleMobilePanel('models')}>
            {t('mobileMenu.models')}
            {isMobileModelsVisible ? (
              <CheckRoundedIcon fontSize="small" />
            ) : null}
          </MenuItem>
          <MenuItem onClick={() => handleToggleMobilePanel('operations')}>
            {t('mobileMenu.operations')}
            {isMobileOperationsVisible ? (
              <CheckRoundedIcon fontSize="small" />
            ) : null}
          </MenuItem>
          <MenuItem onClick={() => handleToggleMobilePanel('language')}>
            {t('mobileMenu.language')}
            {isMobileLanguageVisible ? (
              <CheckRoundedIcon fontSize="small" />
            ) : null}
          </MenuItem>
          <Divider sx={{ my: 0.5, borderColor: 'rgba(190, 216, 239, 0.18)' }} />
          <MenuItem
            disabled={!hasVisibleMobilePanels}
            onClick={handleHideMobilePanels}
            sx={{ color: hasVisibleMobilePanels ? '#ffb4b4' : undefined }}
          >
            {t('mobileMenu.hideAll')}
          </MenuItem>
        </Menu>
        {isMobileLanguageVisible ? <LanguageSwitcher /> : null}
      </Box>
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
              anchors={visibleAnchors}
              matchCountByAnchor={matchCountByAnchor}
              showArrows={isRailWindowed}
              hasHiddenAbove={hasHiddenAbove}
              hasHiddenBelow={hasHiddenBelow}
              hiddenAboveMatchCount={hiddenAboveMatchCount}
              hiddenBelowMatchCount={hiddenBelowMatchCount}
            />
          ) : null}
          <ChatNavRail
            anchors={visibleAnchors}
            activeId={activeAnchorId}
            onNavigate={handleNavigateAnchor}
            visible={true}
            showArrows={isRailWindowed}
            hasHiddenAbove={hasHiddenAbove}
            hasHiddenBelow={hasHiddenBelow}
            onScrollUp={handleRailScrollUp}
            onScrollDown={handleRailScrollDown}
          />
        </Box>
      ) : null}
      <Box
        sx={{
          display: 'flex',
          height: '100%',
          minHeight: 0,
          width: '100%',
          flex: 1,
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

        {/* Left Sidebar Area */}
        <Box
          sx={{
            flex: '0 0 clamp(200px, calc(50vw - 450px), 320px)',
            maxWidth: 320,
            minWidth: 200,
            display: hasVisibleMobilePanels ? 'flex' : 'none',
            position: 'fixed',
            inset: 0,
            width: '100vw',
            height: '100dvh',
            zIndex: (theme) => theme.zIndex.appBar + 1,
            pointerEvents: 'none',
            '@media (min-width: 1300px)': {
              display: 'flex',
              position: 'static',
              inset: 'auto',
              width: 'auto',
              height: 'auto',
              zIndex: 'auto',
              pointerEvents: 'auto',
            },
            flexDirection: 'column',
            justifyContent: 'space-between',
            pt: 2,
            pb: 3.5,
            boxSizing: 'border-box',
          }}
        >
          {/* Top of left sidebar */}
          <Box
            sx={{
              position: 'relative',
              width: '100%',
              minWidth: 0,
              '@media (max-width: 1299px)': {
                position: 'fixed',
                top: 'calc(var(--global-nav-bar-height, 38px) + 12px)',
                left: 15,
                width: 'min(280px, calc(100vw - 40px))',
                display: isMobileOperationsVisible ? 'block' : 'none',
                pointerEvents: 'auto',
                zIndex: 1,
              },
            }}
          >
            <Box
              aria-hidden={!isLeftToolbarExpanded && !isMobileOperationsVisible}
              sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: 3,
                px: 2,
                '@media (max-width: 1299px)': {
                  px: 0,
                },
                boxSizing: 'border-box',
                transform: (isLeftToolbarExpanded || isMobileOperationsVisible)
                  ? 'translateX(0)'
                  : 'translateX(-100%)',
                visibility:
                  isLeftToolbarExpanded || isMobileOperationsVisible
                    ? 'visible'
                    : 'hidden',
                pointerEvents:
                  isLeftToolbarExpanded || isMobileOperationsVisible
                    ? 'auto'
                    : 'none',
                transition:
                  isLeftToolbarExpanded || isMobileOperationsVisible
                    ? 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1), visibility 0s linear 0s'
                    : 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1), visibility 0s linear 420ms',
                '@media (prefers-reduced-motion: reduce)': {
                  transition: 'none',
                },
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
              <Box
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 1,
                  alignItems: 'flex-start',
                }}
              >
                <Box
                  ref={clearHistoryContainerRef}
                  sx={{
                    position: 'relative',
                    width: 36,
                    height: 34,
                    overflow: 'hidden',
                    borderRadius: '4px',
                    transition: 'width 260ms cubic-bezier(0.2, 0.8, 0.2, 1)',
                    '&:hover, &:has(.sidebar-action-button:focus-visible)': {
                      width: 'var(--sidebar-action-expanded-width, 164px)',
                    },
                    '& .sidebar-action-label': {
                      display: 'inline-block',
                      maxWidth: 0,
                      opacity: 0,
                      overflow: 'hidden',
                      whiteSpace: 'nowrap',
                      marginLeft: 0,
                      transition: 'max-width 220ms ease, opacity 160ms ease, margin-left 180ms ease',
                    },
                    '&:hover .sidebar-action-label, &:has(.sidebar-action-button:focus-visible) .sidebar-action-label': {
                      maxWidth: 320,
                      opacity: 1,
                      marginLeft: '6px',
                    },
                  }}
                >
                  <Box
                    component="span"
                    ref={clearHistoryMeasurementRef}
                    aria-hidden="true"
                    sx={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      display: 'inline-block',
                      visibility: 'hidden',
                      pointerEvents: 'none',
                      whiteSpace: 'nowrap',
                      typography: 'button',
                      textTransform: 'uppercase',
                    }}
                  >
                    {clearHistoryLabel}
                  </Box>
                  <Box
                    component="span"
                    ref={clearHistoryReferenceRef}
                    aria-hidden="true"
                    sx={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      display: 'inline-block',
                      visibility: 'hidden',
                      pointerEvents: 'none',
                      whiteSpace: 'nowrap',
                      typography: 'button',
                      textTransform: 'uppercase',
                    }}
                  >
                    {translations.en.chat.clearHistory}
                  </Box>
                  <Button
                    className="sidebar-action-button"
                    size="small"
                    variant="outlined"
                    color="error"
                    startIcon={<DeleteOutlinedIcon />}
                    onClick={handleOpenClearDialog}
                    disabled={!canClearHistory}
                    aria-label={t('chat.clearHistory')}
                    sx={{
                      width: '100%',
                      minWidth: 36,
                      height: 34,
                      px: 1,
                      justifyContent: 'flex-start',
                      borderColor: 'rgba(255, 111, 118, 0.72)',
                      color: '#ff777e',
                      backgroundColor: 'rgba(12, 34, 58, 0.2)',
                      borderRadius: '4px',
                      '&:hover': {
                        borderColor: '#ff8b91',
                        backgroundColor: 'rgba(255, 105, 115, 0.12)',
                      },
                      '&.Mui-disabled': {
                        borderColor: 'rgba(255, 111, 118, 0.24)',
                        color: 'rgba(255, 130, 138, 0.42)',
                      },
                      '& .MuiButton-startIcon': {
                        ml: 0,
                        mr: 0,
                        flexShrink: 0,
                      },
                    }}
                  >
                    <Box component="span" className="sidebar-action-label">
                      {clearHistoryLabel}
                    </Box>
                  </Button>
                </Box>
                {planIds.length > 0 ? (
                  <Box
                    ref={expandCollapseContainerRef}
                    sx={{
                      position: 'relative',
                      width: 36,
                      height: 34,
                      overflow: 'hidden',
                      borderRadius: '4px',
                      transition: 'width 260ms cubic-bezier(0.2, 0.8, 0.2, 1)',
                      '&:hover, &:has(.sidebar-action-button:focus-visible)': {
                        width: 'var(--sidebar-action-expanded-width, 138px)',
                      },
                      '& .sidebar-action-label': {
                        display: 'inline-block',
                        maxWidth: 0,
                        opacity: 0,
                        overflow: 'hidden',
                        whiteSpace: 'nowrap',
                        transition: 'max-width 220ms ease, opacity 160ms ease',
                      },
                      '&:hover .sidebar-action-label, &:has(.sidebar-action-button:focus-visible) .sidebar-action-label': {
                        maxWidth: 320,
                        opacity: 1,
                      },
                    }}
                  >
                    <Box
                      component="span"
                      ref={expandCollapseMeasurementRef}
                      aria-hidden="true"
                      sx={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        display: 'inline-block',
                        visibility: 'hidden',
                        pointerEvents: 'none',
                        whiteSpace: 'nowrap',
                        typography: 'button',
                        textTransform: 'uppercase',
                      }}
                    >
                      {expandCollapseLabel}
                    </Box>
                    <Box
                      component="span"
                      ref={expandCollapseReferenceRef}
                      aria-hidden="true"
                      sx={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        display: 'inline-block',
                        visibility: 'hidden',
                        pointerEvents: 'none',
                        whiteSpace: 'nowrap',
                        typography: 'button',
                        textTransform: 'uppercase',
                      }}
                    >
                      {allPlansExpanded
                        ? translations.en.chat.collapseAll
                        : translations.en.chat.expandAll}
                    </Box>
                    <Button
                      className="sidebar-action-button"
                      size="small"
                      variant="outlined"
                      startIcon={
                        allPlansExpanded ? <UnfoldLessIcon /> : <UnfoldMoreIcon />
                      }
                      onClick={handleToggleAll}
                      disabled={isStreaming}
                      aria-label={allPlansExpanded ? t('chat.collapseAll') : t('chat.expandAll')}
                      sx={{
                        width: '100%',
                        minWidth: 36,
                        height: 34,
                        px: 1,
                        justifyContent: 'flex-start',
                        borderColor: 'rgba(154, 190, 224, 0.72)',
                        color: '#a9c8e8',
                        backgroundColor: 'rgba(12, 34, 58, 0.2)',
                        borderRadius: '4px',
                        '&:hover': {
                          borderColor: '#c0ddf8',
                          backgroundColor: 'rgba(127, 180, 226, 0.12)',
                        },
                        '&.Mui-disabled': {
                          borderColor: 'rgba(154, 190, 224, 0.24)',
                          color: 'rgba(169, 200, 232, 0.42)',
                        },
                        '& .MuiButton-startIcon': {
                          ml: 0,
                          mr: 0,
                          flexShrink: 0,
                        },
                      }}
                    >
                      <Box component="span" className="sidebar-action-label">
                        {expandCollapseLabel}
                      </Box>
                    </Button>
                  </Box>
                ) : null}
                <Box
                  ref={backgroundAnimationContainerRef}
                  sx={{
                    position: 'relative',
                    width: 36,
                    height: 34,
                    overflow: 'hidden',
                    borderRadius: '4px',
                    flexShrink: 0,
                    transition: 'width 260ms cubic-bezier(0.2, 0.8, 0.2, 1)',
                    '&:hover, &:has(.sidebar-action-button:focus-visible), &:has(.sidebar-action-button[aria-expanded="true"])': {
                      width: 'var(--sidebar-action-expanded-width, 204px)',
                    },
                    '& .sidebar-action-label': {
                      display: 'inline-block',
                      maxWidth: 0,
                      opacity: 0,
                      overflow: 'hidden',
                      whiteSpace: 'nowrap',
                      marginLeft: 0,
                      transition: 'max-width 220ms ease, opacity 160ms ease, margin-left 180ms ease',
                    },
                    '&:hover .sidebar-action-label, &:has(.sidebar-action-button:focus-visible) .sidebar-action-label, &:has(.sidebar-action-button[aria-expanded="true"]) .sidebar-action-label': {
                      maxWidth: 320,
                      opacity: 1,
                      marginLeft: '8px',
                    },
                  }}
                >
                  <Box
                    component="span"
                    ref={backgroundAnimationMeasurementRef}
                    aria-hidden="true"
                    sx={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      display: 'inline-block',
                      visibility: 'hidden',
                      pointerEvents: 'none',
                      whiteSpace: 'nowrap',
                      typography: 'button',
                      textTransform: 'uppercase',
                    }}
                  >
                    {backgroundAnimationLabel}
                  </Box>
                  <Box
                    component="span"
                    ref={backgroundAnimationReferenceRef}
                    aria-hidden="true"
                    sx={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      display: 'inline-block',
                      visibility: 'hidden',
                      pointerEvents: 'none',
                      whiteSpace: 'nowrap',
                      typography: 'button',
                      textTransform: 'uppercase',
                    }}
                  >
                    {backgroundAnimationSettings.enabled
                      ? translations.en.background.disable
                      : translations.en.background.enable}
                  </Box>
                  <Button
                    className="sidebar-action-button"
                    size="small"
                    variant="outlined"
                    startIcon={
                      backgroundAnimationSettings.enabled ? (
                        <VisibilityIcon />
                      ) : (
                        <VisibilityOffIcon />
                      )
                    }
                    onClick={(event) => {
                      const anchor = event.currentTarget;
                      setBackgroundAnimationSettingsAnchorEl((currentAnchor) =>
                        currentAnchor ? null : anchor,
                      );
                    }}
                    aria-label={t('background.openSettings')}
                    aria-haspopup="dialog"
                    aria-expanded={Boolean(backgroundAnimationSettingsAnchorEl)}
                    sx={{
                      width: '100%',
                      minWidth: 36,
                      height: 34,
                      px: 1,
                      justifyContent: 'flex-start',
                      whiteSpace: 'nowrap',
                      borderColor: 'rgba(154, 190, 224, 0.72)',
                      color: '#a9c8e8',
                      backgroundColor: 'rgba(12, 34, 58, 0.2)',
                      borderRadius: '4px',
                      '&:hover': {
                        borderColor: '#c0ddf8',
                        backgroundColor: 'rgba(127, 180, 226, 0.12)',
                      },
                      '& .MuiButton-startIcon': {
                        ml: 0,
                        mr: 0,
                        flexShrink: 0,
                      },
                    }}
                  >
                    <Box component="span" className="sidebar-action-label">
                      {backgroundAnimationLabel}
                    </Box>
                  </Button>
                  <Popover
                    open={Boolean(backgroundAnimationSettingsAnchorEl)}
                    anchorEl={backgroundAnimationSettingsAnchorEl}
                    onClose={() => setBackgroundAnimationSettingsAnchorEl(null)}
                    anchorOrigin={{ vertical: 'center', horizontal: 'right' }}
                    transformOrigin={{ vertical: 'center', horizontal: 'left' }}
                  >
                    <Box
                      role="dialog"
                      aria-label={t('background.settings')}
                      sx={{
                        width: 288,
                        maxWidth: 'calc(100vw - 32px)',
                        p: 2,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 1.5,
                      }}
                    >
                      <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                        {t('background.title')}
                      </Typography>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={
                          backgroundAnimationSettings.enabled ? (
                            <VisibilityOffIcon />
                          ) : (
                            <VisibilityIcon />
                          )
                        }
                        onClick={() =>
                          onBackgroundAnimationSettingsChange({
                            enabled: !backgroundAnimationSettings.enabled,
                          })
                        }
                        fullWidth
                        sx={{ justifyContent: 'flex-start' }}
                      >
                        {backgroundAnimationSettings.enabled
                          ? t('background.disable')
                          : t('background.enable')}
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={
                          backgroundAnimationSettings.paused ? (
                            <PlayCircleOutlineOutlinedIcon />
                          ) : (
                            <PauseCircleOutlineOutlinedIcon />
                          )
                        }
                        onClick={() =>
                          onBackgroundAnimationSettingsChange({
                            paused: !backgroundAnimationSettings.paused,
                          })
                        }
                        disabled={!backgroundAnimationSettings.enabled}
                        fullWidth
                        sx={{ justifyContent: 'flex-start' }}
                      >
                        {backgroundAnimationSettings.paused
                          ? t('background.resume')
                          : t('background.pause')}
                      </Button>
                      <Box sx={{ px: 0.5, pt: 0.5 }}>
                        <Box
                          sx={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            mb: 0.5,
                          }}
                        >
                          <Typography variant="body2">{t('background.opacity')}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            {backgroundAnimationSettings.opacity}%
                          </Typography>
                        </Box>
                        <Slider
                          size="small"
                          min={0}
                          max={100}
                          step={1}
                          value={backgroundAnimationSettings.opacity}
                          onChange={(_, value) =>
                            onBackgroundAnimationSettingsChange({
                              opacity: Array.isArray(value) ? (value[0] ?? backgroundAnimationSettings.opacity) : value,
                            })
                          }
                          valueLabelDisplay="auto"
                          valueLabelFormat={(value) => `${value}%`}
                          aria-label={t('background.opacityAria')}
                        />
                      </Box>
                      <Button
                        size="small"
                        color="inherit"
                        variant="text"
                        startIcon={<RestartAltIcon />}
                        onClick={onResetBackgroundAnimationSettings}
                        fullWidth
                        sx={{ justifyContent: 'flex-start' }}
                      >
                        {t('background.reset')}
                      </Button>
                    </Box>
                  </Popover>
                </Box>
                <Tooltip title={t('nav.hideLeftToolbar')} placement="right" arrow>
                  <IconButton
                    disableRipple
                    size="small"
                    onClick={handleToggleLeftToolbar}
                    aria-label={t('nav.hideLeftToolbar')}
                    aria-expanded={isLeftToolbarExpanded}
                    sx={{
                      width: 36,
                      height: 22,
                      minWidth: 36,
                      p: 0,
                      '@media (max-width: 1299px)': {
                        display: 'none',
                      },
                      color: 'rgba(232, 243, 252, 0.3)',
                      background: 'transparent',
                      backgroundColor: 'transparent',
                      border: 0,
                      borderRadius: 0,
                      boxShadow: 'none',
                      '&:hover': {
                        color: '#ffffff',
                        background: 'transparent',
                        backgroundColor: 'transparent',
                        boxShadow: 'none',
                      },
                      '&:focus-visible': {
                        outline: '2px solid #91d9f2',
                        outlineOffset: 2,
                      },
                    }}
                  >
                    <KeyboardArrowLeftRoundedIcon sx={{ fontSize: 28 }} />
                  </IconButton>
                </Tooltip>
              </Box>
            </Box>
            <Tooltip title={t('nav.showLeftToolbar')} placement="right" arrow>
              <IconButton
                disableRipple
                size="small"
                onClick={handleToggleLeftToolbar}
                aria-label={t('nav.showLeftToolbar')}
                aria-expanded={isLeftToolbarExpanded}
                sx={{
                  position: 'absolute',
                  top: 0,
                  left: 16,
                  width: 36,
                  height: 34,
                  minWidth: 36,
                  p: 0,
                  '@media (max-width: 1299px)': {
                    display: 'none',
                  },
                  color: 'rgba(232, 243, 252, 0.3)',
                  background: 'transparent',
                  backgroundColor: 'transparent',
                  border: 0,
                  borderRadius: 0,
                  boxShadow: 'none',
                  opacity: isLeftToolbarExpanded ? 0 : 1,
                  visibility: isLeftToolbarExpanded ? 'hidden' : 'visible',
                  pointerEvents: isLeftToolbarExpanded ? 'none' : 'auto',
                  transition: isLeftToolbarExpanded
                    ? 'opacity 120ms ease, visibility 0s linear 0s'
                    : 'opacity 160ms ease 420ms, visibility 0s linear 420ms',
                  '&:hover': {
                    color: '#ffffff',
                    background: 'transparent',
                    backgroundColor: 'transparent',
                    boxShadow: 'none',
                  },
                  '&:focus-visible': {
                    outline: '2px solid #91d9f2',
                    outlineOffset: 2,
                  },
                  '@media (prefers-reduced-motion: reduce)': {
                    transition: 'none',
                  },
                }}
              >
                <KeyboardArrowRightRoundedIcon sx={{ fontSize: 28 }} />
              </IconButton>
            </Tooltip>
          </Box>

          {/* Bottom of left sidebar */}
          <Box
            sx={{
              display: 'flex',
              alignItems: 'flex-end',
              gap: 1,
              px: 2,
              '@media (max-width: 1299px)': {
                position: 'fixed',
                left: 12,
                bottom: `calc(${inputAreaHeight}px + 38px + env(safe-area-inset-bottom, 0px))`,
                width: 'min(360px, calc(100vw - 24px))',
                boxSizing: 'border-box',
                display: isMobileModelsVisible ? 'flex' : 'none',
                alignItems: 'flex-end',
                padding: 0,
                border: 0,
                borderRadius: 0,
                background: 'transparent',
                backdropFilter: 'none',
                pointerEvents: 'auto',
                zIndex: 1,
              },
            }}
          >
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: 1.5,
                flex: 1,
                minWidth: 0,
              }}
            >
              {compareMode ? (
                <>
                  <Box
                    sx={{
                      display: 'flex',
                      justifyContent: 'flex-start',
                      alignItems: 'center',
                      gap: 1,
                      flexWrap: 'wrap',
                    }}
                  >
                    <Box sx={modelQuotaSurfaceSx}>
                      <ModelQuotaBadge
                        model={compareModelA}
                        label={getModelLabel(compareModelA)}
                        remaining={quota?.remaining[compareModelA] ?? null}
                        limit={quota?.limits[compareModelA] ?? null}
                        allQuotas={allQuotaEntries}
                      />
                    </Box>
                    <Box sx={modelQuotaSurfaceSx}>
                      <ModelQuotaBadge
                        model={compareModelB}
                        label={getModelLabel(compareModelB)}
                        remaining={quota?.remaining[compareModelB] ?? null}
                        limit={quota?.limits[compareModelB] ?? null}
                        allQuotas={allQuotaEntries}
                      />
                    </Box>
                  </Box>
                  <FormControl size="small" sx={modelSelectSurfaceSx}>
                    <InputLabel id="compare-model-a-label">{t('models.modelA')}</InputLabel>
                    <Select
                      labelId="compare-model-a-label"
                      id="compare-model-a-select"
                      value={compareModelA}
                      label={t('models.modelA')}
                      onChange={(event) => setCompareModelA(event.target.value)}
                      disabled={isStreaming}
                      MenuProps={modelSelectMenuProps}
                      renderValue={renderModelValue}
                    >
                      {renderModelOptions()}
                    </Select>
                  </FormControl>
                  <FormControl
                    size="small"
                    sx={{ ...modelSelectSurfaceSx, mt: 1 }}
                  >
                    <InputLabel id="compare-model-b-label">{t('models.modelB')}</InputLabel>
                    <Select
                      labelId="compare-model-b-label"
                      id="compare-model-b-select"
                      value={compareModelB}
                      label={t('models.modelB')}
                      onChange={(event) => setCompareModelB(event.target.value)}
                      disabled={isStreaming}
                      MenuProps={modelSelectMenuProps}
                      renderValue={renderModelValue}
                    >
                      {renderModelOptions()}
                    </Select>
                  </FormControl>
                </>
              ) : (
                <>
                  <Box sx={{ display: 'flex', justifyContent: 'flex-start' }}>
                    <Box sx={modelQuotaSurfaceSx}>
                      <ModelQuotaBadge
                        model={selectedModel}
                        label={getModelLabel(selectedModel)}
                        remaining={quota?.remaining[selectedModel] ?? null}
                        limit={quota?.limits[selectedModel] ?? null}
                        allQuotas={allQuotaEntries}
                      />
                    </Box>
                  </Box>
                  <FormControl
                    size="small"
                    sx={{ ...modelSelectSurfaceSx, mt: 1 }}
                  >
                    <InputLabel id="model-select-label">{t('models.model')}</InputLabel>
                    <Select
                      labelId="model-select-label"
                      id="model-select"
                      value={selectedModel}
                      label={t('models.model')}
                      onChange={handleModelChange}
                      disabled={isStreaming}
                      MenuProps={modelSelectMenuProps}
                      renderValue={renderModelValue}
                    >
                      {renderModelOptions()}
                    </Select>
                  </FormControl>
                </>
              )}
            </Box>
            <Box sx={{ pb: 0 }}>
              <Tooltip title={t('chat.compareModels')}>
                <IconButton
                  color={compareMode ? 'primary' : 'default'}
                  onClick={() => setCompareMode(!compareMode)}
                  disabled={isStreaming}
                  aria-label={t('chat.toggleCompareMode')}
                >
                  <CallSplitIcon />
                </IconButton>
              </Tooltip>
            </Box>
          </Box>
        </Box>

        {/* Right Area */}
        <Box
          sx={{
            flex: '1 1 0%',
            minWidth: 0,
            height: '100%',
            minHeight: 0,
            position: 'relative',
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr)',
            gridTemplateRows: 'minmax(0, 1fr) auto auto',
          }}
        >
          {/*
            The feed extends behind the global navigation bar and input row.
            Both overlays remain interactive only within their own controls.
          */}
          <Box
            ref={scrollContainerRef}
            sx={{
              position: 'absolute',
              gridRow: '1 / 3',
              gridColumn: '1 / -1',
              top: 'calc(0px - var(--global-nav-bar-height, 38px))',
              right: 0,
              bottom: 0,
              left: 0,
              minHeight: 0,
              overflowY: 'auto',
              overflowX: 'hidden',
              width: '100%',
              display: 'flex',
              scrollPaddingTop: 'var(--global-nav-bar-height, 38px)',
              scrollPaddingBottom: `calc(var(--feed-bottom-clearance, 0px) + ${FEED_INPUT_GAP_PX}px)`,
              zIndex: 0,
              '&::-webkit-scrollbar': {
                width: FEED_SCROLLBAR_WIDTH_PX,
              },
              '&::-webkit-scrollbar-track': {
                background: 'transparent',
              },
              '&::-webkit-scrollbar-thumb': {
                minHeight: 40,
                border: '3px solid transparent',
                borderRadius: 6,
                backgroundColor: 'rgba(255, 255, 255, 0.32)',
                backgroundClip: 'content-box',
              },
              '&::-webkit-scrollbar-thumb:hover': {
                backgroundColor: 'rgba(255, 255, 255, 0.56)',
              },
              '&::-webkit-scrollbar-thumb:active': {
                backgroundColor: 'rgba(255, 255, 255, 0.72)',
              },
            }}
          >
            <Box
              sx={{
                flex: '1 0 0%',
                display: 'flex',
                justifyContent: 'center',
                minWidth: 0,
                '@media (min-width: 1300px)': {
                  flex: '1 0 900px',
                  minWidth: 900,
                },
              }}
            >
              <Box
                ref={feedContentRef}
                sx={{
                  width: '100%',
                  minWidth: 0,
                  minHeight: '100%',
                  height: 'max-content',
                  alignSelf: 'flex-start',
                  px: 3,
                  pt: 'calc(var(--global-nav-bar-height, 38px) + 8px)',
                  pb: 'calc(var(--feed-bottom-clearance, 0px) + 8px)',
                  display: 'flex',
                  flexDirection: 'column',
                  boxSizing: 'border-box',
                }}
              >
                <Paper
                  elevation={0}
                  sx={{
                    width: '100%',
                    // Avoid creating a false scroll range for short sessions.
                    flex:
                      messages.length === 0 || visibleRows.length === 0
                        ? 1
                        : '0 0 auto',
                    p: 2,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 2,
                    bgcolor: 'transparent',
                    backgroundImage: 'none',
                    backdropFilter: 'none',
                    WebkitBackdropFilter: 'none',
                    border: 'none',
                    borderRadius: 0,
                    boxShadow: 'none',
                    boxSizing: 'border-box',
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
                        {t('chat.describeIdea')}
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
                        {t('chat.noMessagesMatchFilters')}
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
                            horizontalExpandedIds={horizontalExpandedIds}
                            onToggleCard={handleToggleCard}
                            onDelete={handleDeleteMessage}
                            onCopy={handleCopyMessage}
                            onFeedback={handleMessageFeedback}
                            selectionMode={selectionMode}
                            selected={selectedMessageIds.has(messageId)}
                            onToggleSelected={handleToggleSelected}
                            onStartSelectionExport={handleStartSelectionExport}
                            onOpenDiagram={handleOpenMermaidDialogForPlan}
                            hasPair={computeHasPair(row.sides[0].message)}
                            onRegenerate={handleRegenerate}
                            onRetryOrphanedUser={handleRetryOrphanedUser}
                            onEditMessage={handleEditMessage}
                            anyStreaming={isStreaming}
                            forceExpanded={messageId === searchForceExpandedId}
                            matchCount={matchCountByMessage.get(messageId) ?? 0}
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
                          horizontalExpandedIds={horizontalExpandedIds}
                          onToggleCard={handleToggleCard}
                          onDelete={handleDeleteMessage}
                          onCopy={handleCopyMessage}
                          onFeedback={handleMessageFeedback}
                          selectionMode={selectionMode}
                          leftSelected={selectedMessageIds.has(left.message.id)}
                          rightSelected={selectedMessageIds.has(right.message.id)}
                          onToggleSelected={handleToggleSelected}
                          onStartSelectionExport={handleStartSelectionExport}
                          onOpenDiagram={handleOpenMermaidDialogForPlan}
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
              </Box>
            </Box>
            <Box
              sx={{
                flex: '0 0 clamp(200px, calc(50vw - 450px), 320px)',
                minWidth: 200,
                maxWidth: 320,
                display: 'none',
                '@media (min-width: 1300px)': {
                  display: 'block',
                },
              }}
            />
          </Box>

          {/* Input Area */}
          <Box
            ref={inputAreaRef}
            sx={{
              gridRow: 2,
              gridColumn: '1 / -1',
              display: 'flex',
              width: '100%',
              position: 'relative',
              zIndex: 1,
              '@media (max-width: 1299px)': {
                zIndex: (theme) => theme.zIndex.appBar + 2,
              },
              pointerEvents: 'none',
            }}
          >
            <Box
              sx={{
                flex: '1 0 0%',
                display: 'flex',
                justifyContent: 'center',
                minWidth: 0,
                // Keep the layout layer transparent to hit testing.
                pointerEvents: 'none',
                '@media (min-width: 1300px)': {
                  flex: '1 0 900px',
                  minWidth: 900,
                },
              }}
            >
              <Box
                sx={{
                  width: '100%',
                  minWidth: 0,
                  px: 3,
                  pb: 0,
                  pt: 1,
                  boxSizing: 'border-box',
                  position: 'relative',
                  // Only actual controls may receive pointer events. This keeps
                  // the scrollbar's hit area clear without clipping the glass surface.
                  pointerEvents: 'none',
                  '& .MuiButtonBase-root, & .MuiInputBase-root, & .MuiInputBase-input': {
                    pointerEvents: 'auto',
                  },
                }}
              >
                <ScrollToBottomButton
                  visible={showScrollToBottom}
                  onClick={handleScrollToBottom}
                />
                {selectionMode ? (
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 1,
                      width: '100%',
                    }}
                  >
                    <Button
                      variant="outlined"
                      startIcon={<ArrowBackIcon />}
                      onClick={handleExitSelectionMode}
                    >
                      {t('common.back')}
                    </Button>
                    <ExportMenu
                      messages={selectedMessages}
                      onAfterExport={handleExitSelectionMode}
                      onExported={handleExported}
                      variant="button"
                    />
                  </Box>
                ) : (
                  <Box
                    sx={{
                      width: '100%',
                      '& .MuiOutlinedInput-root': {
                        borderRadius: '26px',
                        color: '#f4f8fc',
                        background: [
                          `linear-gradient(108deg, rgba(31, 55, 82, ${GLASS_SURFACE_OPACITY}) 0%, `,
                          `rgba(15, 40, 68, ${GLASS_SURFACE_OPACITY}) 52%, rgba(5, 31, 59, ${GLASS_SURFACE_OPACITY}) 100%)`,
                        ].join(''),
                        ...glassBackdropSx,
                        boxShadow:
                          'inset 0 1px 0 rgba(210, 230, 248, 0.12)',
                        '& .MuiOutlinedInput-notchedOutline': {
                          borderColor: 'rgba(164, 197, 227, 0.3)',
                          borderRadius: '26px',
                        },
                        '&:hover .MuiOutlinedInput-notchedOutline': {
                          borderColor: 'rgba(191, 220, 244, 0.72)',
                        },
                        '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                          borderColor: '#91d9f2',
                          borderWidth: '1px',
                        },
                      },
                      '& .MuiInputAdornment-root': {
                        color: '#9edcf4',
                      },
                      '& .MuiIconButton-root': {
                        color: '#9edcf4',
                      },
                    }}
                  >
                    <ChatInput
                      onSend={handleSend}
                      onStop={handleStopStreaming}
                      isStreaming={isStreaming}
                      disabled={isStreaming}
                      onError={setErrorMessage}
                    />
                  </Box>
                )}
              </Box>
            </Box>
            <Box
              sx={{
                flex: '0 0 clamp(200px, calc(50vw - 450px), 320px)',
                minWidth: 200,
                maxWidth: 320,
                display: 'none',
                '@media (min-width: 1300px)': {
                  display: 'block',
                },
              }}
            />
          </Box>

          {/* Privacy notices remain below the input and are session-only dismissible. */}
          <Box
            sx={{
              gridRow: 3,
              gridColumn: '1 / -1',
              display: 'flex',
              width: '100%',
              minHeight: 24,
              boxSizing: 'border-box',
              position: 'relative',
              zIndex: 1,
            }}
          >
            {isPrivacyNoticeVisible ? (
              <>
                <Box
                  sx={{
                    flex: '1 0 0%',
                    display: 'flex',
                    justifyContent: 'center',
                    minWidth: 0,
                    '@media (min-width: 1300px)': {
                      flex: '1 0 900px',
                      minWidth: 900,
                    },
                  }}
                >
                  <Box
                    sx={{
                      width: '100%',
                      minWidth: 0,
                      px: 3,
                      mt: { xs: '4px', sm: 0.75 },
                      boxSizing: 'border-box',
                    }}
                  >
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexWrap: 'wrap',
                        columnGap: 1.25,
                        rowGap: 0.5,
                        width: '100%',
                      }}
                    >
                      <Box
                        sx={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 0.5,
                        }}
                      >
                        <Tooltip title={t('privacy.information')} placement="top" arrow>
                          <IconButton
                            size="small"
                            aria-label={t('privacy.ariaLabel')}
                            sx={{
                              width: 16,
                              height: 16,
                              minWidth: 16,
                              p: 0,
                              color: 'text.secondary',
                            }}
                          >
                            <InfoOutlinedIcon sx={{ fontSize: '0.8rem' }} />
                          </IconButton>
                        </Tooltip>
                        <Typography
                          component="span"
                          sx={{ fontSize: '0.65rem', color: 'text.secondary' }}
                        >
                          {t('privacy.dataStored')}
                        </Typography>
                      </Box>
                      <Typography variant="caption" sx={{ opacity: 0.5 }}>
                        ·
                      </Typography>
                      <Typography
                        component="span"
                        sx={{ fontSize: '0.65rem', color: 'text.secondary' }}
                      >
                        {t('privacy.aiWarning')}
                      </Typography>
                      <Tooltip title={t('privacy.dismiss')} placement="top" arrow>
                        <IconButton
                          size="small"
                          onClick={() => setIsPrivacyNoticeVisible(false)}
                          aria-label={t('privacy.dismiss')}
                          sx={{
                            width: 18,
                            height: 18,
                            minWidth: 18,
                            p: 0,
                            ml: 0.25,
                            color: 'text.secondary',
                            '&:hover': { color: 'text.primary' },
                          }}
                        >
                          <CloseOutlinedIcon sx={{ fontSize: '0.9rem' }} />
                        </IconButton>
                      </Tooltip>
                    </Box>
                  </Box>
                </Box>
                <Box
                  sx={{
                    flex: '0 0 clamp(200px, calc(50vw - 450px), 320px)',
                    minWidth: 200,
                    maxWidth: 320,
                    display: 'none',
                    '@media (min-width: 1300px)': {
                      display: 'block',
                    },
                  }}
                />
              </>
            ) : null}
          </Box>
        </Box>
      </Box>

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
          {t('dialogs.clearHistoryTitle')}
        </DialogTitle>
        <DialogContent>
          <DialogContentText id="clear-history-dialog-description">
            {t('dialogs.clearHistoryDescription')}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseClearDialog}>{t('common.cancel')}</Button>
          <Button
            onClick={handleConfirmClear}
            color="error"
            variant="contained"
            autoFocus
          >
            {t('dialogs.clearHistoryAction')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={pendingImport !== null}
        onClose={onCancelImport}
        aria-labelledby="import-replace-dialog-title"
        aria-describedby="import-replace-dialog-description"
      >
        <DialogTitle id="import-replace-dialog-title">
          {t('dialogs.replaceSessionTitle')}
        </DialogTitle>
        <DialogContent>
          <DialogContentText id="import-replace-dialog-description">
            {t('dialogs.replaceSessionDescription', { count: pendingImportCount })}
            {pendingImportIsMarkdown ? ` ${t('dialogs.markdownImportNote')}` : ''}
            {' '}{t('dialogs.irreversible')}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={onCancelImport}>{t('common.cancel')}</Button>
          <Button
            onClick={onConfirmImport}
            color="primary"
            variant="contained"
            autoFocus
          >
            {t('common.replace')}
          </Button>
        </DialogActions>
      </Dialog>

      <SystemPromptViewer
        open={isPromptDialogOpen}
        onClose={handleClosePromptDialog}
        prompt={promptSettings.prompt}
        templateId={promptSettings.templateId}
        onApply={onApplyPrompt}
      />

      <MermaidViewerDialog
        open={isMermaidDialogOpen}
        onClose={handleCloseMermaidDialog}
        code={selectedMermaidCode ?? lastPlanMermaidCode}
      />
    </>
  );
}

export default ChatPage;
