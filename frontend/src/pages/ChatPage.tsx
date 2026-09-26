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
// History normalization:
//   - When the conversation is sent to the API, assistant messages are
//     normalized to a clean human-readable form: "answer" responses are
//     reduced to their "text" field, "plan" responses are rendered as a
//     compact Markdown summary. The raw JSON is never replayed to the
//     model, because doing so caused the model to echo its own JSON with
//     subtle schema deviations, which the parser then rejected (raw JSON
//     leaked into the chat) or, worse, corrupted the parse of previously
//     valid plan cards on re-render.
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
//     (including Markdown ones) down the column. The feed's own
//     scrollbar lets the user reach everything that overflows the
//     viewport.
//   - Each rendered message is wrapped in a Box with "flexShrink: 0".
//     Without this, MUI's Card (which sets "overflow: hidden" by default
//     to clip to its rounded corners) has its automatic minimum height
//     resolve to 0 inside the column flex container, and flex-shrink
//     compresses the expanded card back into the viewport instead of
//     letting it overflow the feed.
//
// MUI v9 notes:
//   - TextField no longer accepts the legacy "inputProps" / "InputProps"
//     props; they were unified into a single "slotProps" object with
//     "htmlInput" and "input" slots respectively.
//   - System layout props on Stack / Typography / Chip must be passed
//     through "sx", not as direct props.
//
// React 19 note:
//   - The global "JSX" namespace was removed from @types/react 19. Use
//     explicitly imported types (ReactNode, ReactElement) instead of
//     "JSX.Element". The message variable below is typed as ReactNode,
//     which is the natural type for anything inserted as JSX children.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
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
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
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
import ChatMessage from '../components/chat/ChatMessage';
import IdeaCard from '../components/chat/IdeaCard';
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

const generateId = (): string =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

interface RenderedMessage {
  message: UIMessage;
  parsed: ProjectResponse | null;
}

// Converts an assistant message's raw content into a clean, human-readable
// form suitable for replaying back to the model. Replaying the raw JSON was
// the root cause of two user-visible bugs:
//   1. The model, seeing its own JSON as conversation history, started to
//      echo it with subtle schema drift, which the parser rejected. The
//      result was raw JSON leaking into the chat feed instead of a card.
//   2. Successful plan cards could lose their parse result on subsequent
//      renders when the surrounding conversation changed.
// For "answer" responses we simply replay the "text" field. For "plan"
// responses we render a compact Markdown representation that mirrors what
// the user actually sees in the card. Unparsable content is passed through
// unchanged so the model still sees whatever the previous turn produced.
function normalizeAssistantContentForHistory(content: string): string {
  const parsed = parseProjectResponse(content);
  if (!parsed) {
    return content;
  }

  if (parsed.kind === 'answer') {
    return parsed.text;
  }

  const lines: string[] = ['## Development Plan', '', '### Summary'];
  parsed.summary.forEach((bullet) => lines.push(`- ${bullet}`));

  if (parsed.stack.length > 0) {
    lines.push('', '### Tech Stack');
    parsed.stack.forEach((area) => {
      const alternatives = area.options
        .map((option) =>
          option.note ? `${option.name} (${option.note})` : option.name,
        )
        .join('; ');
      lines.push(`- **${area.area}**: ${alternatives}`);
    });
  }

  parsed.sections.forEach((section) => {
    lines.push('', `### ${section.title}`);
    if (section.type === 'table') {
      lines.push(`| ${section.columns.join(' | ')} |`);
      lines.push(`| ${section.columns.map(() => '---').join(' | ')} |`);
      section.rows.forEach((row) => {
        lines.push(`| ${row.join(' | ')} |`);
      });
    } else {
      section.items.forEach((item) => {
        lines.push(
          item.description
            ? `- **${item.title}**: ${item.description}`
            : `- ${item.title}`,
        );
      });
    }
  });

  if (parsed.risks.length > 0) {
    lines.push('', '### Risks');
    parsed.risks.forEach((risk) => {
      const severity = risk.severity ? ` [${risk.severity}]` : '';
      const description = risk.description ? `: ${risk.description}` : '';
      lines.push(`- **${risk.title}**${severity}${description}`);
    });
  }

  return lines.join('\n');
}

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

      const assistantId = generateId();
      const assistantPlaceholder: UIMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        isStreaming: true,
        timestamp: Date.now(),
      };

      // Normalize assistant history before sending it upstream. This
      // prevents the model from seeing (and then echoing) its own raw JSON,
      // which previously caused schema drift and parse failures.
      const conversationForApi: ChatApiMessage[] = [
        { role: 'system', content: systemPrompt },
        ...messages.map(
          (m): ChatApiMessage => ({
            role: m.role,
            content:
              m.role === 'assistant'
                ? normalizeAssistantContentForHistory(m.content)
                : m.content,
          }),
        ),
        { role: 'user', content: text },
      ];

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
    [messages, selectedModel, systemPrompt],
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

  // Ids of messages that render as collapsible plan cards.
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
  // which includes all text hidden inside collapsed plan cards.
  const trimmedQuery = searchQuery.trim().toLowerCase();
  const isSearching = trimmedQuery.length > 0;

  const visibleMessages = useMemo(() => {
    if (!trimmedQuery) {
      return renderedMessages;
    }
    return renderedMessages.filter(({ message }) =>
      message.content.toLowerCase().includes(trimmedQuery),
    );
  }, [renderedMessages, trimmedQuery]);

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
        ) : visibleMessages.length === 0 ? (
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
          visibleMessages.map(({ message, parsed }) => {
            let content: ReactNode;
            if (parsed?.kind === 'plan') {
              // During an active search, always reveal the full plan so the
              // matched (possibly hidden) content is visible to the user.
              const isExpanded = isSearching || expandedIds.has(message.id);
              content = (
                <IdeaCard
                  plan={parsed}
                  expanded={isExpanded}
                  onToggle={() => handleToggleCard(message.id)}
                />
              );
            } else if (parsed?.kind === 'answer') {
              content = (
                <ChatMessage message={{ ...message, content: parsed.text }} />
              );
            } else {
              content = <ChatMessage message={message} />;
            }

            // "flexShrink: 0" is critical. MUI's Card sets
            // "overflow: hidden" by default, which forces the flex item's
            // automatic minimum height to resolve to 0 inside the column
            // flex container. Without this wrapper, an expanded card would
            // be compressed by flex-shrink instead of overflowing the feed.
            return (
              <Box key={message.id} sx={{ flexShrink: 0 }}>
                {content}
              </Box>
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