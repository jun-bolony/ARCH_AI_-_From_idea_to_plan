// Renders a single chat message with a distinct visual style for user / assistant.
// Assistant messages are rendered as formatted Markdown; user messages stay plain text.
//
// Search integration:
//   - Accepts an optional `query`. When set, both branches highlight
//     matches: the assistant branch forwards it to MarkdownContent
//     (rehype-based highlight); the user branch uses HighlightedText
//     (manual inline wrap, preserves the pre-wrap layout).
import { memo } from 'react';
import { Box, Paper } from '@mui/material';
import HighlightedText from './HighlightedText';
import MarkdownContent from './MarkdownContent';
import type { UIMessage } from '../../types/chat';

interface ChatMessageProps {
  message: UIMessage;
  query?: string;
}

function ChatMessageComponent({ message, query }: ChatMessageProps) {
  const isUser = message.role === 'user';
  const hasQuery = Boolean(query && query.trim());

  return (
    <Box
      sx={{
        display: 'flex',
        justifyContent: isUser ? 'flex-end' : 'flex-start',
        width: '100%',
      }}
    >
      <Paper
        elevation={1}
        sx={{
          px: 2,
          py: 1.5,
          maxWidth: { xs: '90%', sm: '80%' },
          bgcolor: isUser ? 'primary.main' : 'background.paper',
          color: isUser ? 'primary.contrastText' : 'text.primary',
          borderRadius: 2,
        }}
      >
        {isUser ? (
          <Box
            component="div"
            sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
          >
            {hasQuery ? (
              <HighlightedText
                text={message.content}
                query={query ?? ''}
                messageId={message.id}
              />
            ) : (
              message.content
            )}
          </Box>
        ) : (
          <MarkdownContent
            content={message.content}
            query={query}
            messageId={message.id}
          />
        )}

        {message.isStreaming && (
          <Box
            component="span"
            aria-hidden="true"
            sx={{
              display: 'inline-block',
              width: '8px',
              height: '1em',
              ml: 0.5,
              mt: 0.5,
              bgcolor: 'currentColor',
              verticalAlign: 'text-bottom',
              animation: 'chat-blink 1s step-start infinite',
              '@keyframes chat-blink': {
                '50%': { opacity: 0 },
              },
            }}
          />
        )}
      </Paper>
    </Box>
  );
}

const ChatMessage = memo(ChatMessageComponent);

export default ChatMessage;