// Renders a single chat message with a distinct visual style for user / assistant.
// Assistant messages are rendered as formatted Markdown; user messages stay plain text.
import { memo } from 'react';
import { Box, Paper } from '@mui/material';
import MarkdownContent from './MarkdownContent';
import type { UIMessage } from '../../types/chat';

interface ChatMessageProps {
  message: UIMessage;
}

function ChatMessageComponent({ message }: ChatMessageProps) {
  const isUser = message.role === 'user';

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
            {message.content}
          </Box>
        ) : (
          <MarkdownContent content={message.content} />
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