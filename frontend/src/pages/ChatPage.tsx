// Main chat page: message feed, model selector, input, streaming state,
// and error surface.
//
// Response dispatch:
//   - "plan"   -> structured IdeaCard
//   - "answer" -> rendered as a normal assistant Markdown message
//   - unparsed -> rendered as a normal assistant Markdown message
//
// While a message is streaming, it is always rendered as a normal
// ChatMessage (raw text). After streaming completes it is parsed and,
// if a structured response is recognized, replaced with the appropriate
// card.
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Box,
  Container,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Typography,
} from '@mui/material';
import type { SelectChangeEvent } from '@mui/material';
import ChatInput from '../components/chat/ChatInput';
import ChatMessage from '../components/chat/ChatMessage';
import IdeaCard from '../components/chat/IdeaCard';
import ErrorSnackbar from '../components/common/ErrorSnackbar';
import { streamChat } from '../services/api';
import { AVAILABLE_MODELS } from '../types/chat';
import type { ChatApiMessage, UIMessage } from '../types/chat';
import { parseProjectResponse } from '../utils/parseProjectPlan';
import { ARCHITECT_SYSTEM_PROMPT } from '../constants/systemPrompt';

const generateId = (): string =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

function ChatPage() {
  const [messages, setMessages] = useState<UIMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [selectedModel, setSelectedModel] = useState<string>(
    AVAILABLE_MODELS[0].value,
  );
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages]);

  const handleModelChange = useCallback(
    (event: SelectChangeEvent<string>): void => {
      setSelectedModel(event.target.value);
    },
    [],
  );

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
      </Box>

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
        ) : (
          messages.map((message) => {
            if (message.role === 'assistant' && !message.isStreaming) {
              const parsed = parseProjectResponse(message.content);
              if (parsed?.kind === 'plan') {
                return <IdeaCard key={message.id} plan={parsed} />;
              }
              if (parsed?.kind === 'answer') {
                return (
                  <ChatMessage
                    key={message.id}
                    message={{ ...message, content: parsed.text }}
                  />
                );
              }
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
    </Container>
  );
}

export default ChatPage;