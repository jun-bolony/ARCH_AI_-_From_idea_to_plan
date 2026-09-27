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
// File-size refactor (post-Stage 8):
//   - Pure helpers (id generation, history normalization, conversation
//     building, row grouping, pair-diff label, model label lookup) now
//     live in ./chatPageHelpers.ts.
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
//     removed (for example, on Clear history). This guarantees that a
//     card that was successfully parsed stays rendered even as new
//     messages stream in and the messages array is recreated.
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
import TuneIcon from '@mui/icons-material/Tune';
import UnfoldLessIcon from '@mui/icons-material/UnfoldLess';
import UnfoldMoreIcon from '@mui/icons-material/UnfoldMore';
import ChatInput from '../components/chat/ChatInput';
import {
  ComparePairRow,
  SingleMessageRow,
} from '../components/chat/MessageRows';
import SystemPromptViewer from '../components/chat/SystemPromptViewer';
import ErrorSnackbar from '../components/common/ErrorSnackbar';
import { streamChat } from '../services/api';
import { AVAILABLE_MODELS } from '../types/chat';
import type {
  ChatApiMessage,
  ProjectResponse,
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
        // reused as-is.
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

        const runStream = async (
          model: string,
          conversation: ChatApiMessage[],
          targetId: string,
        ): Promise<void> => {
          try {
            await streamChat({
              messages: conversation,
              model,
              onChunk: (chunk) => {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === targetId
                      ? { ...m, content: m.content + chunk }
                      : m,
                  ),
                );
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
            setMessages((prev) =>
              prev.map((m) =>
                m.id === targetId ? { ...m, isStreaming: false } : m,
              ),
            );
          }
        };

        try {
          await Promise.all([
            runStream(modelA, conversationA, placeholderA.id),
            runStream(modelB, conversationB, placeholderB.id),
          ]);
        } finally {
          setIsStreaming(false);
        }
        return;
      }

      // Single mode (unchanged behavior).
      const assistantId = generateId();
      const assistantPlaceholder: UIMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        isStreaming: true,
        timestamp: Date.now(),
      };

      const conversationForApi = buildConversation(
        messages,
        systemPrompt,
        text,
        null,
      );

      setMessages((prev) => [...prev, userMessage, assistantPlaceholder]);
      setIsStreaming(true);

      try {
        await streamChat({
          messages: conversationForApi,
          model: selectedModel,
          onChunk: (chunk) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, content: m.content + chunk }
                  : m,
              ),
            );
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
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, isStreaming: false } : m,
          ),
        );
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

  const canClearHistory = messages.length > 0 && !isStreaming;

  return (
    <Container
      maxWidth="md"
      sx={{
        height: '100vh',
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