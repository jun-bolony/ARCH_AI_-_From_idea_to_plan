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
//   - Paired responses are rendered side by side using SplitView. On
//     md+ screens they appear as two equal columns; on xs they stack.
//   - A block-level diff (Summary / Tech Stack / Sections / Risks) is
//     computed between the two parsed plans; when they differ, an
//     informational Alert above the pair lists the diverging blocks.
//   - The backend is not modified: the compare mode is a pure frontend
//     fan-out of two independent SSE streams. Each stream keeps its own
//     reader and AbortSignal handling; the existing single-model code
//     path is preserved byte-for-byte.
//
// Stage 9 (Metrics and quality assessment):
//   - Each assistant response is timed on the client (from the moment
//     streamChat() is invoked to the moment the [DONE] marker arrives).
//   - Token usage is delivered by the backend as a final SSE chunk
//     (see chatController.ts) and attached to the message.
//   - MessageMetricsBar renders latency + tokens + Save / Dismiss
//     controls below each finished response.
//   - SessionDashboard renders aggregate stats above the feed:
//     average latency, total tokens, saved / rated.
//   - Metrics and feedback are persisted to sessionStorage together
//     with the rest of the message.
//
// Stage 10 (Export to working artifacts):
//   - An ExportMenu icon button in the header offers six exports:
//     session as Markdown, session as JSON, and last plan as README.md,
//     schema.sql, openapi.yaml, and a Mermaid architecture diagram.
//   - All formatting logic lives in utils/exportFormats.ts (pure) and
//     the file-writing logic lives in utils/fileExport.ts (File System
//     Access API with a Blob-download fallback).
//
// Stage 11 (UX infrastructure, layout integration):
//   - The app shell (App.tsx) now renders a GlobalNavBar above the
//     routed content, so this page's Container switches from
//     height: '100vh' to height: '100%'. All other behavior on this
//     page is unchanged.
//
// File-size refactor (post-Stage 8):
//   - Pure helpers (id generation, history normalization, conversation
//     building, row grouping, pair-diff label, model label lookup,
//     latency formatting) now live in ./chatPageHelpers.ts.
//   - Presentational row components (MessageSideContent,
//     SingleMessageRow, ComparePairRow) now live in
//     ../components/chat/MessageRows.tsx.
//   - This file is the orchestrator: state, effects, handlers and the
//     layout JSX. No behavior changed during the split.
//
// History normalization:
//   - When the conversation is sent to the API, assistant messages are
//     normalized to a clean human-readable form: "answer" responses are
//     reduced to their "text" field, "plan" responses are rendered as a
//     compact Markdown summary. The raw JSON is never replayed to the
//     model, because doing so caused the model to echo its own JSON with
//     subtle schema deviations.
//   - In compare mode, each model receives only its own prior assistant
//     turns; user turns are shared. In single mode, one response from
//     each historical pair is kept (the first one), so the context stays
//     coherent when the user switches back from compare to single.
//
// Parse cache:
//   - parseProjectResponse is invoked at most once per (message id,
//     message content) pair. The cache is pruned whenever a message is
//     removed (for example, on Clear history or on individual delete).
//     This guarantees that a card that was successfully parsed stays
//     rendered even as new messages stream in and the messages array is
//     recreated.
//
// Single-scroll feed:
//   - The message feed (Paper) is the only vertical scroll container in
//     the session. IdeaCard has no internal scrollbar; an expanded card
//     grows to its natural height and pushes the surrounding messages
//     (including Markdown ones) down the column.
//   - Each rendered message is wrapped in a Box with "flexShrink: 0"
//     (this wrapper now lives inside SingleMessageRow / ComparePairRow,
//     in components/chat/MessageRows.tsx). Without this, MUI's Card
//     (which sets "overflow: hidden" by default to clip to its rounded
//     corners) has its automatic minimum height resolve to 0 inside the
//     column flex container, and flex-shrink compresses the expanded
//     card back into the viewport instead of letting it overflow the
//     feed.
//
// Post-Stage 13 additions:
//   - Single-mode assistant placeholders now carry a modelId so the
//     model chip above each response (rendered by MessageSideContent)
//     works uniformly in both single and compare modes.
//   - An AbortController is created for every send (single or compare)
//     and its signal is forwarded to streamChat. The Stop button in the
//     header calls abort() on that controller, which cancels the
//     upstream fetch (services/api.ts already handles AbortError by
//     returning silently) and lets the existing finally blocks mark the
//     placeholder as finished. If the aborted stream produced no
//     content, the empty placeholder is removed from the feed.
//   - Each message now has a small delete button (rendered by
//     MessageSideContent). handleDeleteMessage removes the message from
//     state and drops its id from expandedIds. The parse cache is
//     pruned automatically by the renderedMessages useMemo.
//
// MUI v9 notes:
//   - TextField no longer accepts the legacy "inputProps" / "InputProps"
//     props; they were unified into a single "slotProps" object with
//     "htmlInput" and "input" slots respectively.
//   - System layout props on Stack / Typography / Chip must be passed
//     through "sx", not as direct props.
//   - Switch's onChange is typed as
//     (event: ChangeEvent<HTMLInputElement>, checked: boolean) => void.
//     Earlier code used MouseEvent for this handler, which is not
//     assignable to MUI v9's SwitchProps (TS2322). The handler signature
//     below uses the correct ChangeEvent type. Behavior is unchanged:
//     the handler only forwards the boolean "checked" value.
//
// React 19 note:
//   - The global "JSX" namespace was removed from @types/react 19. Use
//     explicitly imported types (ReactNode, ReactElement) instead of
//     "JSX.Element". In this file the child components accept/return
//     ReactNode from their own signatures.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import {
  Alert,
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
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import SearchIcon from '@mui/icons-material/Search';
import StopCircleOutlinedIcon from '@mui/icons-material/StopCircleOutlined';
import TuneIcon from '@mui/icons-material/Tune';
import UnfoldLessIcon from '@mui/icons-material/UnfoldLess';
import UnfoldMoreIcon from '@mui/icons-material/UnfoldMore';
import ChatInput from '../components/chat/ChatInput';
import ExportMenu from '../components/chat/ExportMenu';
import {
  ComparePairRow,
  SingleMessageRow,
} from '../components/chat/MessageRows';
import SessionDashboard from '../components/chat/SessionDashboard';
import type { SessionStats } from '../components/chat/SessionDashboard';
import SystemPromptViewer from '../components/chat/SystemPromptViewer';
import ErrorSnackbar from '../components/common/ErrorSnackbar';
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
  DEFAULT_COMPARE_MODEL_A,
  DEFAULT_COMPARE_MODEL_B,
  buildConversation,
  computePairDiffLabel,
  generateId,
  groupIntoRows,
} from './chatPageHelpers';
import type { RenderedMessage, RenderRow } from './chatPageHelpers';

function ChatPage() {
  const [messages, setMessages] = useState<UIMessage[]>(() => loadHistory());
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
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
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Holds the AbortController for the currently running stream (single
  // mode: one controller; compare mode: one shared controller that
  // aborts both parallel fetches). Cleared in the finally block of
  // handleSend so that a stale controller is never invoked by the Stop
  // button. The ref is intentionally not part of React state: the
  // controller is an implementation detail that must not trigger a
  // re-render, and the Stop button's visibility is already driven by
  // isStreaming.
  const abortControllerRef = useRef<AbortController | null>(null);

  // Per-message parse cache. Keyed by message id; the stored entry is
  // invalidated whenever the message content changes (which only happens
  // for the streaming placeholder, and that path is excluded from the
  // cache). This guarantees a successfully parsed card stays parsed across
  // re-renders triggered by unrelated messages streaming in.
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
  // Persistence is skipped while a response is streaming so the incomplete
  // assistant placeholder is never written to storage. The final write
  // happens when the stream finishes and isStreaming flips back to false.
  // Stage 9 metrics and feedback are part of UIMessage and therefore
  // persisted together with the rest of the message.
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

  // Stage 9: applies a rating to an assistant message. Passing
  // undefined clears the current rating (used when the user clicks the
  // active rating button a second time).
  const handleMessageFeedback = useCallback(
    (id: string, feedback: MessageFeedback | undefined): void => {
      setMessages((prev) =>
        prev.map((m) => (m.id === id ? { ...m, feedback } : m)),
      );
    },
    [],
  );

  // Post-Stage 13: aborts the currently running stream (if any). The
  // upstream fetch is cancelled by the AbortSignal that was already
  // forwarded to streamChat; services/api.ts treats the resulting
  // AbortError as a silent early return, so the existing finally blocks
  // in handleSend settle the placeholder and flip isStreaming back to
  // false. Clicking Stop when nothing is streaming is a safe no-op.
  const handleStop = useCallback((): void => {
    abortControllerRef.current?.abort();
  }, []);

  // Post-Stage 13: removes a single message from the feed. The parse
  // cache entry for this id is pruned automatically by the
  // renderedMessages useMemo on the next render, and the id is dropped
  // from expandedIds so a stale entry cannot linger. If the deleted
  // message was part of a compare pair, groupIntoRows will simply
  // render the remaining side as a single-side row on the next pass.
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

  const handleSend = useCallback(
    async (text: string): Promise<void> => {
      const userMessage: UIMessage = {
        id: generateId(),
        role: 'user',
        content: text,
        timestamp: Date.now(),
      };

      if (compareMode) {
        // Compare mode: create a shared pair id, two assistant
        // placeholders, and fire two parallel streams. Each stream is
        // independent (its own fetch / reader / AbortSignal handling in
        // services/api.ts), so the existing single-mode machinery is
        // reused as-is. Stage 9 metrics are tracked independently per
        // stream.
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
        );
        const conversationB = buildConversation(
          messages,
          systemPrompt,
          text,
          modelB,
        );

        setMessages((prev) => [
          ...prev,
          userMessage,
          placeholderA,
          placeholderB,
        ]);
        setIsStreaming(true);

        // One shared AbortController for both parallel fetches: the
        // Stop button cancels the whole pair at once.
        const controller = new AbortController();
        abortControllerRef.current = controller;

        const runStream = async (
          model: string,
          conversation: ChatApiMessage[],
          targetId: string,
        ): Promise<void> => {
          // Stage 9: latency is measured from the moment the request
          // is fired to the moment the stream terminates. Usage comes
          // from the backend's final SSE chunk. The holder object
          // avoids TypeScript's control-flow narrowing across the
          // callback boundary.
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
            // Mark the placeholder as finished, then drop it if the
            // aborted stream never produced any content (so a Stop
            // press before the first token does not leave an empty
            // bubble behind).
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
        // Post-Stage 13: single-mode responses now also carry a
        // modelId so MessageSideContent can render the same model chip
        // that compare-mode responses have always shown.
        modelId: selectedModel,
      };

      const conversationForApi = buildConversation(
        messages,
        systemPrompt,
        text,
        null,
      );

      setMessages((prev) => [...prev, userMessage, assistantPlaceholder]);
      setIsStreaming(true);

      // Post-Stage 13: one controller per single-mode send. The Stop
      // button aborts it.
      const controller = new AbortController();
      abortControllerRef.current = controller;

      // Stage 9: latency and usage capture, same pattern as compare
      // mode. Latency is measured client-side; usage comes from the
      // backend's final SSE chunk.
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
        // Mark the placeholder as finished and drop it if the aborted
        // stream never produced any content.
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
    ],
  );

  // Pre-parse each finished assistant message. The result is cached per
  // (id, content) pair so that re-renders triggered by unrelated messages
  // never re-run the parser on an already-parsed message. This is what
  // keeps plan cards stable while the conversation grows.
  const renderedMessages = useMemo<RenderedMessage[]>(() => {
    const cache = parseCacheRef.current;

    // Prune cache entries for messages that no longer exist.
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

  // Group flat rendered messages into visual rows so that compare pairs
  // are rendered as a single unit (side by side) rather than as two
  // independent stacked messages.
  const renderedRows = useMemo<RenderRow[]>(
    () => groupIntoRows(renderedMessages),
    [renderedMessages],
  );

  // Ids of messages that render as collapsible plan cards. Includes both
  // single-mode plans and per-side plans inside compare pairs.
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

  // Filter messages by search query. Searches the raw message content,
  // which includes all text hidden inside collapsed plan cards. In
  // compare mode, a row is kept if ANY of its sides match, so a matched
  // pair remains displayed as a pair.
  const trimmedQuery = searchQuery.trim().toLowerCase();
  const isSearching = trimmedQuery.length > 0;

  const visibleRows = useMemo(() => {
    if (!trimmedQuery) {
      return renderedRows;
    }
    return renderedRows.filter((row) =>
      row.sides.some(({ message }) =>
        message.content.toLowerCase().includes(trimmedQuery),
      ),
    );
  }, [renderedRows, trimmedQuery]);

  // Switch's onChange receives a ChangeEvent<HTMLInputElement>, not a
  // MouseEvent. Using the correct type keeps the handler assignable to
  // MUI v9's SwitchProps without any casts. The handler only forwards
  // the boolean "checked" value to state, so behavior is unchanged.
  const handleCompareModeChange = useCallback(
    (_event: ChangeEvent<HTMLInputElement>, checked: boolean): void => {
      setCompareMode(checked);
    },
    [],
  );

  // Stage 9: aggregate session stats for the SessionDashboard. Returns
  // null when no message has finished with metrics yet, so the
  // dashboard is hidden until the first completed response arrives.
  const sessionStats = useMemo<SessionStats | null>(() => {
    const withMetrics = messages.filter(
      (m) => m.role === 'assistant' && !m.isStreaming && m.metrics,
    );
    if (withMetrics.length === 0) {
      return null;
    }

    let totalLatency = 0;
    let totalTokens = 0;
    let savedCount = 0;
    let dismissedCount = 0;

    for (const m of withMetrics) {
      const metrics = m.metrics;
      if (!metrics) {
        continue;
      }
      totalLatency += metrics.latencyMs;
      totalTokens += metrics.totalTokens;
      if (m.feedback === 'saved') {
        savedCount += 1;
      } else if (m.feedback === 'dismissed') {
        dismissedCount += 1;
      }
    }

    return {
      avgLatencyMs: Math.round(totalLatency / withMetrics.length),
      totalTokens,
      savedCount,
      dismissedCount,
      ratedCount: savedCount + dismissedCount,
    };
  }, [messages]);

  const canClearHistory = messages.length > 0 && !isStreaming;

  return (
    <Container
      maxWidth="md"
      sx={{
        // Stage 11: the app shell now renders a GlobalNavBar above this
        // page, so this Container fills the remaining vertical space
        // instead of the whole viewport.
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

          <ExportMenu messages={messages} disabled={isStreaming} />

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

      {sessionStats ? <SessionDashboard stats={sessionStats} /> : null}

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
              No messages match your search.
            </Typography>
          </Box>
        ) : (
          visibleRows.map((row) => {
            if (row.sides.length === 1) {
              return (
                <SingleMessageRow
                  key={row.key}
                  side={row.sides[0]}
                  isSearching={isSearching}
                  expandedIds={expandedIds}
                  onToggleCard={handleToggleCard}
                  onFeedback={handleMessageFeedback}
                  onDelete={handleDeleteMessage}
                />
              );
            }

            const left = row.sides[0];
            const right = row.sides[1] ?? row.sides[0];
            const diffLabel = computePairDiffLabel(left, right);

            return (
              <ComparePairRow
                key={row.key}
                left={left}
                right={right}
                diffLabel={diffLabel}
                isSearching={isSearching}
                expandedIds={expandedIds}
                onToggleCard={handleToggleCard}
                onFeedback={handleMessageFeedback}
                onDelete={handleDeleteMessage}
              />
            );
          })
        )}
      </Paper>

      <ChatInput onSend={handleSend} disabled={isStreaming} />

      <ErrorSnackbar
        open={errorMessage.length > 0}
        message={errorMessage}
        onClose={() => setErrorMessage('')}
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