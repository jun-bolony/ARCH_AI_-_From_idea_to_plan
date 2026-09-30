// frontend/src/components/chat/MessageRows.tsx
//
// Presentational components for rendering feed rows. Extracted from
// ChatPage.tsx as part of the file-size refactor.
//
// This module owns the visual structure of a single message row and of
// a compare pair row, but it does not own any application state. All
// state (expandedIds, search query flag, toggle handler, feedback
// handler) is passed in as props by ChatPage.
//
// The wrapper Box with "flexShrink: 0" is part of each row so the
// single-scroll feed contract continues to hold: an expanded card grows
// to its natural height, pushes the surrounding messages down, and
// never gets compressed by the column flex container. MUI's Card sets
// "overflow: hidden" by default, which would otherwise resolve its
// automatic minimum height to 0 inside a column flex parent.
//
// Stage 9: MessageSideContent now also renders MessageMetricsBar below
// the response content when the message has finished streaming and has
// metrics attached. The feedback handler is threaded through from
// ChatPage via the onFeedback prop.
//
// Stage 13 (Final polish and adaptivity):
//   - All three exported components are wrapped in React.memo. The
//     ChatPage orchestrator recreates these rows only when the messages
//     array actually changes (renderedMessages is memoized on
//     [messages]), so memoization here reliably skips re-renders
//     triggered by unrelated state changes (search query, expand /
//     collapse toggles, feedback updates on a different message,
//     snackbar visibility, etc.).

import { memo } from 'react';
import { Alert, Box, Chip } from '@mui/material';
import type { ReactNode } from 'react';
import ChatMessage from './ChatMessage';
import IdeaCard from './IdeaCard';
import MessageMetricsBar from './MessageMetricsBar';
import SplitView from './SplitView';
import { getModelLabel } from '../../pages/chatPageHelpers';
import type { RenderedMessage } from '../../pages/chatPageHelpers';
import type { MessageFeedback } from '../../types/chat';

interface MessageSideContentProps {
  side: RenderedMessage;
  isSearching: boolean;
  expandedIds: Set<string>;
  onToggleCard: (id: string) => void;
  onFeedback: (id: string, feedback: MessageFeedback | undefined) => void;
}

// Renders one side of a row (either a single message or one half of a
// compare pair). Dispatches on the parsed response kind:
//   - "plan"   -> IdeaCard (collapsible)
//   - "answer" -> ChatMessage with content replaced by parsed.text
//   - else     -> ChatMessage with the raw message content
// When the message is a finished assistant response with metrics, a
// compact MessageMetricsBar is rendered below the content.
export const MessageSideContent = memo(function MessageSideContent({
  side,
  isSearching,
  expandedIds,
  onToggleCard,
  onFeedback,
}: MessageSideContentProps): ReactNode {
  const { message, parsed } = side;

  let content: ReactNode;
  if (parsed?.kind === 'plan') {
    const isExpanded = isSearching || expandedIds.has(message.id);
    content = (
      <IdeaCard
        plan={parsed}
        expanded={isExpanded}
        onToggle={() => onToggleCard(message.id)}
      />
    );
  } else if (parsed?.kind === 'answer') {
    content = <ChatMessage message={{ ...message, content: parsed.text }} />;
  } else {
    content = <ChatMessage message={message} />;
  }

  const metrics = message.metrics;
  const showMetrics =
    message.role === 'assistant' &&
    !message.isStreaming &&
    metrics !== undefined;

  return (
    <>
      {content}
      {showMetrics && metrics ? (
        <MessageMetricsBar
          metrics={metrics}
          feedback={message.feedback}
          onFeedback={(fb) => onFeedback(message.id, fb)}
        />
      ) : null}
    </>
  );
});

interface SingleMessageRowProps {
  side: RenderedMessage;
  isSearching: boolean;
  expandedIds: Set<string>;
  onToggleCard: (id: string) => void;
  onFeedback: (id: string, feedback: MessageFeedback | undefined) => void;
}

// Renders a row that contains exactly one message (a user message, or a
// single-model assistant response).
export const SingleMessageRow = memo(function SingleMessageRow({
  side,
  isSearching,
  expandedIds,
  onToggleCard,
  onFeedback,
}: SingleMessageRowProps): ReactNode {
  return (
    <Box sx={{ flexShrink: 0 }}>
      <MessageSideContent
        side={side}
        isSearching={isSearching}
        expandedIds={expandedIds}
        onToggleCard={onToggleCard}
        onFeedback={onFeedback}
      />
    </Box>
  );
});

interface ComparePairRowProps {
  left: RenderedMessage;
  right: RenderedMessage;
  diffLabel: string | null;
  isSearching: boolean;
  expandedIds: Set<string>;
  onToggleCard: (id: string) => void;
  onFeedback: (id: string, feedback: MessageFeedback | undefined) => void;
}

// Renders one compare pair: an optional "Differs: ..." alert, followed
// by a SplitView with a model chip + side content in each column.
export const ComparePairRow = memo(function ComparePairRow({
  left,
  right,
  diffLabel,
  isSearching,
  expandedIds,
  onToggleCard,
  onFeedback,
}: ComparePairRowProps): ReactNode {
  return (
    <Box sx={{ flexShrink: 0 }}>
      {diffLabel ? (
        <Alert severity="info" sx={{ mb: 1, py: 0.25 }}>
          Differs: {diffLabel}
        </Alert>
      ) : null}
      <SplitView
        left={
          <Box>
            <Box sx={{ mb: 0.5 }}>
              <Chip
                size="small"
                variant="outlined"
                color="primary"
                label={getModelLabel(left.message.modelId)}
              />
            </Box>
            <MessageSideContent
              side={left}
              isSearching={isSearching}
              expandedIds={expandedIds}
              onToggleCard={onToggleCard}
              onFeedback={onFeedback}
            />
          </Box>
        }
        right={
          <Box>
            <Box sx={{ mb: 0.5 }}>
              <Chip
                size="small"
                variant="outlined"
                color="primary"
                label={getModelLabel(right.message.modelId)}
              />
            </Box>
            <MessageSideContent
              side={right}
              isSearching={isSearching}
              expandedIds={expandedIds}
              onToggleCard={onToggleCard}
              onFeedback={onFeedback}
            />
          </Box>
        }
      />
    </Box>
  );
});