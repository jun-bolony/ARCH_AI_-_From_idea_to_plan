// Renders a single chat message with a distinct visual style for user / assistant.
// Assistant messages are rendered as formatted Markdown; user messages stay plain text.
//
// Search integration:
//   - Accepts an optional `query`. When set, both branches highlight
//     matches: the assistant branch forwards it to MarkdownContent
//     (rehype-based highlight); the user branch uses HighlightedText
//     (manual inline wrap, preserves the pre-wrap layout).
//
// Alignment (post-Stage 15 refinement):
//   - User messages stay right-aligned (flex-end).
//   - Assistant Markdown answers are centred in the chat area
//     (justifyContent: 'center') while their internal text is left-
//     aligned by the caller (MessageRows). The width constraint for
//     assistant answers is owned by the parent in MessageRows so that
//     MessageMetricsBar stays inside the same bounds as the Paper.
import { memo } from 'react';
import { Box, LinearProgress, Paper, Typography } from '@mui/material';
import HighlightedText from './HighlightedText';
import MarkdownContent from './MarkdownContent';
import type { UIMessage } from '../../types/chat';
import { GLASS_SURFACE_OPACITY, glassBackdropSx } from '../../styles/glass';
import { useLanguage } from '../../context/LanguageContext';

interface ChatMessageProps {
  message: UIMessage;
  query?: string;
}

function ChatMessageComponent({ message, query }: ChatMessageProps) {
  const { t } = useLanguage();
  const isUser = message.role === 'user';
  const hasQuery = Boolean(query && query.trim());

  return (
    <Box
      sx={{
        display: 'flex',
        justifyContent: isUser ? 'flex-end' : 'center',
        width: '100%',
      }}
    >
      <Paper
        elevation={1}
        sx={{
          px: 2,
          py: 1.5,
          // User keeps its own maxWidth. Assistant fills the constrained
          // parent provided by MessageSideContent so the metrics bar
          // never exceeds the Markdown body.
          ...(isUser
            ? { maxWidth: { xs: '90%', sm: '80%' } }
            : { width: '100%' }),
          bgcolor: isUser
            ? `rgba(143, 188, 227, ${GLASS_SURFACE_OPACITY})`
            : 'background.paper',
          color: isUser ? 'primary.contrastText' : 'text.primary',
          ...glassBackdropSx,
          boxShadow: [
            '0 8px 22px rgba(0, 10, 25, 0.16)',
            'inset 0 0 0 1px rgba(210, 232, 250, 0.15)',
            'inset 0 1px 0 rgba(255, 255, 255, 0.12)',
          ].join(', '),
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

        {message.isStreaming && !isUser && message.content.trim().length === 0 ? (
          <Box
            role="status"
            aria-live="polite"
            aria-busy="true"
            sx={{
              display: 'flex',
              flexDirection: 'column',
              gap: 1,
              width: '100%',
              py: 0.25,
            }}
          >
            <Typography variant="body2" color="text.secondary">
              {t('chat.generatingResponse')}
            </Typography>
            <LinearProgress
              variant="indeterminate"
              aria-label={t('chat.generatingResponse')}
              sx={{
                height: 4,
                borderRadius: 999,
              }}
            />
          </Box>
        ) : message.isStreaming && message.content.trim().length > 0 ? (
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
        ) : null}
      </Paper>
    </Box>
  );
}

const ChatMessage = memo(ChatMessageComponent);

export default ChatMessage;