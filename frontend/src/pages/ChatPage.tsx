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
// MUI v9 notes:
//   - TextField no longer accepts the legacy "inputProps" / "InputProps"
//     props; they were unified into a single "slotProps" object with
//     "htmlInput" and "input" slots respectively.
//   - System layout props on Stack / Typography / Chip must be passed
//     through "sx", not as direct props.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  TextField,
  Typography,
} from '@mui/material';
import type { SelectChangeEvent } from '@mui/material';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import SearchIcon from '@mui/icons-material/Search';
import UnfoldLessIcon from '@mui/icons-material/UnfoldLess';
import UnfoldMoreIcon from '@mui/icons-material/UnfoldMore';
import ChatInput from '../components/chat/ChatInput';
import ChatMessage from '../components/chat/ChatMessage';
import IdeaCard from '../components/chat/IdeaCard';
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
import { ARCHITECT_SYSTEM_PROMPT } from '../constants/systemPrompt';

const generateId = (): string =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

interface RenderedMessage {
  message: UIMessage;
  parsed: ProjectResponse | null;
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
  const scrollContainerRef = useRef<HTMLDivElement>(null);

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

      const conversationForApi: ChatApiMessage[] = [
        { role: 'system', content: ARCHITECT_SYSTEM_PROMPT },
        ...messages.map(
          (m): ChatApiMessage => ({ role: m.role, content: m.content }),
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
    [messages, selectedModel],
  );

  // Pre-parse each finished assistant message once per messages change.
  const renderedMessages = useMemo<RenderedMessage[]>(
    () =>
      messages.map((message) => ({
        message,
        parsed:
          message.role === 'assistant' && !message.isStreaming
            ? parseProjectResponse(message.content)
            : null,
      })),
    [messages],
  );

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
            if (parsed?.kind === 'plan') {
              // During an active search, always reveal the full plan so the
              // matched (possibly hidden) content is visible to the user.
              const isExpanded = isSearching || expandedIds.has(message.id);
              return (
                <IdeaCard
                  key={message.id}
                  plan={parsed}
                  expanded={isExpanded}
                  onToggle={() => handleToggleCard(message.id)}
                />
              );
            }
            if (parsed?.kind === 'answer') {
              return (
                <ChatMessage
                  key={message.id}
                  message={{ ...message, content: parsed.text }}
                />
              );
            }
            return <ChatMessage key={message.id} message={message} />;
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
    </Container>
  );
}

export default ChatPage;