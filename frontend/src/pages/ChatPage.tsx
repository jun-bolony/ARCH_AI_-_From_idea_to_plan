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
//     "ai-chat-history" and restored on mount. It is never sent to the
//     server for storage.
//   - A "Clear history" action wipes the session after confirmation.
//   - An informational banner reminds the user that data is tab-local.
//
// Stage 7 (Transparency and prompt customization):
//   - A "System Prompt" button opens a modal where the user can inspect,
//     edit, and template the system prompt sent with every request.
//   - The selected template id and the current prompt are persisted to
//     localStorage via utils/promptStorage.ts. Clearing the chat history
//     does NOT reset the prompt settings - they are separate concerns.
//
// Stage 8 (Multi-LLM compare mode):
//   - A "Compare" switch turns the single-model input into a pair of
//     model selectors (Model A / Model B).
//   - When compare mode is active, one user message triggers two
//     PARALLEL requests to the existing POST /api/chat endpoint (one per
//     selected model). Both responses stream into two assistant
//     placeholders that share a comparePairId.
//   - Paired responses are rendered side by side using SplitView.
//   - The backend is not modified: the compare mode is a pure frontend
//     fan-out of two independent SSE streams.
//
// Stage 9 (Metrics and quality assessment):
//   - Each assistant response is timed on the client.
//   - Token usage is delivered by the backend as a final SSE chunk and
//     attached to the message.
//   - MessageMetricsBar renders latency, tokens, and a pair of thumbs
//     up / thumbs down buttons below each finished response.
//   - SessionDashboard renders aggregate stats above the feed:
//     average latency, total tokens, and the liked / disliked tally.
//
// Adaptive planning (preferences from feedback):
//   - Thumbs up / thumbs down ratings feed a lightweight preference
//     profile (utils/preferences.ts). Once the profile crosses a
//     minimum-signal threshold, a compact directive block is appended
//     to the system prompt of every subsequent request, nudging the
//     model toward the style (typically detail level) the user has
//     endorsed.
//   - The block is never persisted: it is recomputed from UIMessage[]
//     on every send, so Clear history and message deletion both reset
//     it automatically.
//   - The internal rating values are unchanged from Stage 9:
//     'saved' = thumbs up, 'dismissed' = thumbs down.
//
// Stage 10 (Export to working artifacts):
//   - ExportMenu offers six exports: session as Markdown, session as
//     JSON, and last plan as README.md, schema.sql, openapi.yaml, and a
//     Mermaid diagram.
//   - All formatting logic lives in utils/exportFormats.ts (pure) and
//     the file-writing logic lives in utils/fileExport.ts.
//
// Session import:
//   - A dedicated ImportMenu in the header exposes two import entries
//     (JSON, MD). The parsers live in utils/importFormats.ts (pure)
//     and the file-reading logic lives in utils/fileImport.ts.
//   - JSON import is lossless: the full UIMessage[] is restored,
//     including metrics, feedback, modelId and comparePairId.
//   - Markdown import is lossy: only the role and the text content are
//     recovered. Structured plan cards, metrics, compare pairs and
//     model labels are not restored.
//   - Import always REPLACES the current session. When the current
//     session is non-empty, a confirmation dialog is shown first. The
//     restored array is picked up by the existing auto-save effect and
//     written to sessionStorage under the same key; no new storage key
//     is introduced.
//
// Stage 11 (UX infrastructure, layout integration):
//   - The app shell (App.tsx) renders a GlobalNavBar above the routed
//     content; this page's Container uses height: '100%'.
//
// Selection mode (per-message export):
//   - Two entry points: the header Export button (pre-selects every
//     message) and the small export trigger below each finished
//     assistant response (pre-selects only that message).
//   - While selection mode is active, ChatInput is replaced by a
//     dedicated row containing a Back button (leaves the mode) and an
//     Export button (the transformed Send button, which opens the
//     ExportMenu dropdown).
//   - Every message shows a circular checkbox on its left. Both user
//     messages and assistant responses are selectable.
//   - The ExportMenu dropdown receives only the currently selected
//     messages; plan-specific options are enabled only when a plan is
//     present among the selection.
//   - After an export option is chosen, the app leaves selection mode
//     automatically.
//   - selectionMode / selectedMessageIds are ephemeral: they are NOT
//     persisted to sessionStorage, and they are cleared on Clear
//     history.
//
// Filter sidebar:
//   - A left-hand MUI Drawer exposes turn-level filters: feedback,
//     model, mode (single / compare), token bounds, and message
//     integrity.
//   - Filtering is purely visual: hidden turns are removed from
//     visibleRows but never from UIMessage[], sessionStorage, or the
//     conversation sent to the API.
//   - A turn is one user message plus all assistant replies that
//     immediately follow it. Hiding a turn hides both the request
//     and every reply that belongs to it.
//   - On stream start the filters are reset and the sidebar is closed
//     so that an in-flight response can never be hidden by a stale
//     filter.
//   - The active filter count is shown as a badge on the filter icon
//     button in the header.
//
// History normalization:
//   - When the conversation is sent to the API, assistant messages are
//     normalized to a clean human-readable form: "answer" responses are
//     reduced to their "text" field, "plan" responses are rendered as a
//     compact Markdown summary. The raw JSON is never replayed to the
//     model.
//
// Parse cache:
//   - parseProjectResponse is invoked at most once per (message id,
//     message content) pair. The cache is pruned whenever a message is
//     removed.
//
// Single-scroll feed:
//   - The message feed (Paper) is the only vertical scroll container in
//     the session. Each rendered message is wrapped in a Box with
//     "flexShrink: 0" (inside SingleMessageRow / ComparePairRow).
//
// Voice dictation:
//   - ChatInput owns the microphone UX. Speech recognition errors
//     (permission denied, network failure) are forwarded up via the
//     onError prop and rendered in the existing ErrorSnackbar through
//     setErrorMessage.
//
// Success notifications:
//   - A separate SuccessSnackbar mirrors the error surface. Two flows
//     feed it: a successful file export (filename reported by
//     saveTextFile, including a user-chosen name) and a successful
//     session import (with the count of restored messages).
//   - The success message is a plain string held in local state. It is
//     not persisted and not derived from UIMessage, so it has no
//     interaction with the Zero Server Storage policy.
//
// MUI v9 notes:
//   - TextField no longer accepts the legacy "inputProps" / "InputProps"
//     props; they were unified into a single "slotProps" object with
//     "htmlInput" and "input" slots respectively.
//   - System layout props on Stack / Typography / Chip must be passed
//     through "sx", not as direct props.
//   - Switch's onChange is typed as
//     (event: ChangeEvent<HTMLInputElement>, checked: boolean) => void.
//
// React 19 note:
//   - The global "JSX" namespace was removed from @types/react 19. Use
//     explicitly imported types (ReactNode, ReactElement) instead of
//     "JSX.Element".
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import ExportMenu from '../components/chat/ExportMenu';
import FilterSidebar from '../components/chat/FilterSidebar';
import ImportMenu from '../components/chat/ImportMenu';
import {
  ComparePairRow,
  SingleMessageRow,
} from '../components/chat/MessageRows';
import SessionDashboard from '../components/chat/SessionDashboard';
import type { SessionStats } from '../components/chat/SessionDashboard';
import SystemPromptViewer from '../components/chat/SystemPromptViewer';
import ErrorSnackbar from '../components/common/ErrorSnackbar';
import SuccessSnackbar from '../components/common/SuccessSnackbar';
import { streamChat } from '../services/api';
import { AVAILABLE_MODELS } from '../types/chat';
import type {
  ChatApiMessage,
  MessageFeedback,
  MessageMetrics,
  ProjectResponse,
  TokenUsage,
  UIMessage,
} from '../types/chat';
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
import type { ChatFilters } from '../utils/chatFilters';
import type { ImportResult } from '../utils/importFormats';
import {
  DEFAULT_COMPARE_MODEL_A,
  DEFAULT_COMPARE_MODEL_B,
  buildConversation,
  generateId,
  groupIntoRows,
} from './chatPageHelpers';
import type { RenderedMessage, RenderRow } from './chatPageHelpers';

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
  // Stage 8: compare mode state.
  const [compareMode, setCompareMode] = useState(false);
  const [compareModelA, setCompareModelA] = useState<string>(
    DEFAULT_COMPARE_MODEL_A,
  );
  const [compareModelB, setCompareModelB] = useState<string>(
    DEFAULT_COMPARE_MODEL_B,
  );
  // Per-pair diff mode. Keys are comparePairId values. The set lives
  // only in memory and is intentionally not persisted.
  const [diffModePairs, setDiffModePairs] = useState<Set<string>>(new Set());
  // Selection mode (per-message export). Both flags are ephemeral and
  // are intentionally not persisted: selection mode is a transient
  // inspection / export state, not a user preference.
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedMessageIds, setSelectedMessageIds] = useState<Set<string>>(
    new Set(),
  );
  // Filter sidebar state. Filters are purely visual and are reset on
  // every new send so that a streaming response can never be hidden by
  // a stale filter. Both values are ephemeral.
  const [filters, setFilters] = useState<ChatFilters>(() => ({
    ...DEFAULT_FILTERS,
  }));
  const [isFilterSidebarOpen, setIsFilterSidebarOpen] = useState(false);
  // Import staging. When the user picks a session file and the current
  // chat is non-empty, the parsed ImportResult is stored here and a
  // confirmation dialog is shown. On confirm the staged result is
  // applied; on cancel it is dropped. When the current chat is empty,
  // the import is applied immediately and this state stays null.
  const [pendingImport, setPendingImport] = useState<ImportResult | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Holds the AbortController for the currently running stream. Cleared
  // in the finally block of handleSend so that a stale controller is
  // never invoked by the Stop button.
  const abortControllerRef = useRef<AbortController | null>(null);

  // Per-message parse cache.
  const parseCacheRef = useRef<
    Map<string, { content: string; parsed: ProjectResponse | null }>
  >(new Map());

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages]);

  // Persist the chat history to sessionStorage on every settled change.
  // Persistence is skipped while a response is streaming so the
  // incomplete assistant placeholder is never written to storage.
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
    // Diff mode and selection mode are ephemeral; clearing the chat
    // history also discards them.
    setDiffModePairs(new Set());
    setSelectionMode(false);
    setSelectedMessageIds(new Set());
    // Filters are ephemeral as well; reset them and close the sidebar.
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

  const systemPrompt = promptSettings.prompt;

  // Adaptive planning: derive the preference profile from the current
  // messages and, if it is ready, format it as a short directive block.
  // Both values are recomputed whenever the messages array changes; the
  // block is null until the profile crosses its thresholds, so the very
  // first requests are unaffected. The profile is never persisted: it
  // is always derived from the in-memory message list, which keeps the
  // Zero Server Storage policy intact and makes Clear history /
  // deletion reset the personalization automatically.
  const preferenceProfile = useMemo(
    () => computePreferenceProfile(messages),
    [messages],
  );

  const preferenceBlock = useMemo(
    () => formatPreferenceBlock(preferenceProfile),
    [preferenceProfile],
  );

  // --- Filter sidebar handlers ------------------------------------------

  const handleOpenFilters = useCallback((): void => {
    setIsFilterSidebarOpen(true);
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

  // Feedback handler: attaches or clears the per-message rating. The
  // value is stored verbatim in UIMessage.feedback, which means it is
  // persisted by the existing auto-save effect and immediately picked
  // up by the preference profile on the next send.
  const handleMessageFeedback = useCallback(
    (id: string, feedback: MessageFeedback | undefined): void => {
      setMessages((prev) =>
        prev.map((m) => (m.id === id ? { ...m, feedback } : m)),
      );
    },
    [],
  );

  // --- Selection mode handlers ------------------------------------------

  // Enters selection mode with the given ids pre-selected. Used by both
  // entry points: the header Export button (all ids) and the per-message
  // export trigger (a single id).
  const handleEnterSelectionMode = useCallback(
    (preSelectedIds: string[]): void => {
      setSelectedMessageIds(new Set(preSelectedIds));
      setSelectionMode(true);
    },
    [],
  );

  // Leaves selection mode and clears the selection.
  const handleExitSelectionMode = useCallback((): void => {
    setSelectionMode(false);
    setSelectedMessageIds(new Set());
  }, []);

  // Toggles a single message in the current selection.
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

  // Header Export trigger: enter selection mode with every message
  // pre-selected.
  const handleMainExportClick = useCallback((): void => {
    handleEnterSelectionMode(messages.map((m) => m.id));
  }, [messages, handleEnterSelectionMode]);

  // Per-message Export trigger: enter selection mode with only the
  // target message pre-selected.
  const handleStartSelectionExport = useCallback(
    (id: string): void => {
      handleEnterSelectionMode([id]);
    },
    [handleEnterSelectionMode],
  );

  // The messages that are currently selected, in their original order.
  // Passed straight into ExportMenu, which handles both the session
  // exports and the "last plan" exports.
  const selectedMessages = useMemo(
    () => messages.filter((m) => selectedMessageIds.has(m.id)),
    [messages, selectedMessageIds],
  );

  // --- End selection mode handlers --------------------------------------

  // --- Export success handler -------------------------------------------

  // Called by ExportMenu after saveTextFile resolves with a saved file
  // name. The name is the user-chosen one when the File System Access
  // API is used, and the proposed one when the Blob fallback is used.
  // Not called on cancel (saveTextFile resolves to null in that case).
  const handleExported = useCallback((filename: string): void => {
    setSuccessMessage(`Saved as "${filename}".`);
  }, []);

  // --- End export success handler ---------------------------------------

  // --- Import handlers --------------------------------------------------

  // Applies a parsed session to the current state. Used both for the
  // "session was empty, import immediately" path and for the "user
  // confirmed the replace dialog" path. The auto-save effect persists
  // the new message array to sessionStorage under the existing key; no
  // new storage key is introduced.
  //
  // A success notification with the count of restored messages is set
  // here so that both import paths surface the same confirmation.
  const applyImportedSession = useCallback((result: ImportResult): void => {
    setMessages(result.messages);
    setExpandedIds(new Set());
    setSearchQuery('');
    setDiffModePairs(new Set());
    setSelectionMode(false);
    setSelectedMessageIds(new Set());
    setFilters({ ...DEFAULT_FILTERS });
    setIsFilterSidebarOpen(false);
    // Sync the model selector to the first assistant model found in the
    // imported session so that follow-up requests stay on a model the
    // session already used. When the imported session has no assistant
    // modelId, the current selection is left untouched.
    const restoredModel = result.messages.find(
      (m) => m.role === 'assistant' && m.modelId,
    )?.modelId;
    if (restoredModel) {
      setSelectedModel(restoredModel);
    }
    // Success notification. The count reflects every UIMessage that was
    // restored (both user turns and assistant responses). Grammar is
    // adjusted for the singular case.
    const importedCount = result.messages.length;
    setSuccessMessage(
      `Imported ${importedCount} message${importedCount === 1 ? '' : 's'}.`,
    );
  }, []);

  // Entry point invoked by ImportMenu when a file was successfully
  // parsed. When the current session is empty the import is applied
  // immediately; otherwise the result is staged behind a confirmation
  // dialog so the user cannot accidentally lose an in-progress session.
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

        const runStream = async (
          model: string,
          conversation: ChatApiMessage[],
          targetId: string,
        ): Promise<void> => {
          const startTime = performance.now();
          const usageHolder: { usage: TokenUsage | undefined } = {
            usage: undefined,
          };

          try {
            await streamChat({
              messages: conversation,
              model,
              signal: controller.signal,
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
        };

        try {
          await Promise.all([
            runStream(modelA, conversationA, placeholderA.id),
            runStream(modelB, conversationB, placeholderB.id),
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

      const startTime = performance.now();
      const usageHolder: { usage: TokenUsage | undefined } = {
        usage: undefined,
      };

      try {
        await streamChat({
          messages: conversationForApi,
          model: selectedModel,
          signal: controller.signal,
          onChunk: (chunk) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, content: m.content + chunk }
                  : m,
              ),
            );
          },
          onUsage: (usage) => {
            usageHolder.usage = usage;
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
            m.id === assistantId
              ? { ...m, isStreaming: false, metrics }
              : m,
          );
          return updated.filter(
            (m) => !(m.id === assistantId && m.content.length === 0),
          );
        });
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
  // individual messages. This is what keeps a hidden turn's request
  // and reply together: either both are visible or both are hidden.
  //
  // The pipeline is skipped entirely when no filter is active, which
  // keeps the default rendering path identical to before.
  const conversationTurns = useMemo(
    () => computeConversationTurns(messages),
    [messages],
  );

  const messageToTurnMap = useMemo(
    () => mapMessagesToTurns(conversationTurns),
    [conversationTurns],
  );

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

  const handleCompareModeChange = useCallback(
    (_event: ChangeEvent<HTMLInputElement>, checked: boolean): void => {
      setCompareMode(checked);
    },
    [],
  );

  // Aggregate session stats for the SessionDashboard. In addition to
  // latency and tokens, this aggregates the liked / disliked tally from
  // UIMessage.feedback so the dashboard can show the rating activity and
  // drive the personalization indicator.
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

  // Derived values for the import confirmation dialog. When
  // pendingImport is null the dialog is not rendered, so these values
  // are only used for display and never trigger a stale-render issue.
  const pendingImportCount = pendingImport?.messages.length ?? 0;
  const pendingImportIsMarkdown = pendingImport?.fidelity === 'markdown';

  return (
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

          <Tooltip title="Filters">
            <span>
              <Badge badgeContent={activeFilterCount} color="primary">
                <IconButton
                  size="small"
                  onClick={handleOpenFilters}
                  aria-label="Open filters"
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
            </>
          ) : (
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
                  onFeedback={handleMessageFeedback}
                  selectionMode={selectionMode}
                  selected={selectedMessageIds.has(messageId)}
                  onToggleSelected={handleToggleSelected}
                  onStartSelectionExport={handleStartSelectionExport}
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
                onFeedback={handleMessageFeedback}
                selectionMode={selectionMode}
                leftSelected={selectedMessageIds.has(left.message.id)}
                rightSelected={selectedMessageIds.has(right.message.id)}
                onToggleSelected={handleToggleSelected}
                onStartSelectionExport={handleStartSelectionExport}
                diffModeEnabled={diffModePairs.has(pairId)}
                onToggleDiffMode={handleToggleDiffMode}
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

      <FilterSidebar
        open={isFilterSidebarOpen}
        onClose={handleCloseFilters}
        filters={filters}
        onChange={handleFiltersChange}
        availableModels={usedModels}
        resultCount={filterResultCount}
        totalCount={conversationTurns.length}
      />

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
    </Container>
  );
}

export default ChatPage;