// frontend/src/components/chat/MessageRows.tsx
//
// Presentational components for rendering feed rows. Extracted from
// ChatPage.tsx as part of the file-size refactor.
//
// This module owns the visual structure of a single message row and of
// a compare pair row, but it does not own any application state. All
// state (expandedIds, search query flag, toggle handler, feedback
// handler, delete handler) is passed in as props by ChatPage.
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
//
// Post-Stage 13 additions:
//   - The model chip that used to live only inside ComparePairRow has
//     been moved into MessageSideContent. This makes the label appear
//     uniformly above every assistant response, whether it was produced
//     in single mode or in compare mode. Single-mode placeholders now
//     carry a modelId (see ChatPage.handleSend), so the same chip shows
//     up there too. ComparePairRow no longer renders its own chip to
//     avoid a duplicate.
//   - Each message row now has a small delete icon in the top-right
//     corner, revealed on hover via the "&:hover .msg-delete-btn"
//     rule on the wrapping Box. The button is hidden entirely while the
//     message is still streaming so an in-flight response cannot be
//     deleted from under its own stream. The onDelete handler is
//     threaded through from ChatPage.
import { memo } from 'react';
import { Alert, Box, Chip, IconButton } from '@mui/material';
import type { ReactNode } from 'react';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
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
  onDelete: (id: string) => void;
}

// Renders one side of a row (either a single message or one half of a
// compare pair). Dispatches on the parsed response kind:
//   - "plan"   -> IdeaCard (collapsible)
//   - "answer" -> ChatMessage with content replaced by parsed.text
//   - else     -> ChatMessage with the raw message content
// When the message is a finished assistant response with metrics, a
// compact MessageMetricsBar is rendered below the content.
// A model chip is rendered above the content for every assistant
// message that carries a modelId. A small delete icon is revealed on
// hover in the top-right corner; it is hidden while the message is
// still streaming.
export const MessageSideContent = memo(function MessageSideContent({
  side,
  isSearching,
  expandedIds,
  onToggleCard,
  onFeedback,
  onDelete,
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

  // Single-mode assistant responses now carry a modelId, so the same
  // model chip that previously existed only inside ComparePairRow is
  // rendered here for every assistant message that has one. This keeps
  // the label consistent between single and compare modes and lets
  // ComparePairRow drop its own duplicate chip.
  const showModelChip =
    message.role === 'assistant' && Boolean(message.modelId);

  // The delete button is hidden while a message is still streaming so
  // an in-flight response cannot be removed from under its own stream.
  // User messages never have isStreaming, so they always show the
  // button.
  const showDeleteButton = !message.isStreaming;

  return (
    <Box
      sx={{
        position: 'relative',
        '&:hover .msg-delete-btn': { opacity: 1 },
      }}
    >
      {showModelChip ? (
        <Box sx={{ mb: 0.5 }}>
          <Chip
            size="small"
            variant="outlined"
            color="primary"
            label={getModelLabel(message.modelId)}
          />
        </Box>
      ) : null}
      {content}
      {showMetrics && metrics ? (
        <MessageMetricsBar
          metrics={metrics}
          feedback={message.feedback}
          onFeedback={(fb) => onFeedback(message.id, fb)}
        />
      ) : null}
      {showDeleteButton ? (
        <IconButton
          className="msg-delete-btn"
          size="small"
          onClick={() => onDelete(message.id)}
          aria-label="Delete message"
          sx={{
            position: 'absolute',
            top: 0,
            right: 0,
            opacity: 0,
            transition: 'opacity 0.15s',
            zIndex: 2,
          }}
        >
          <DeleteOutlinedIcon fontSize="small" />
        </IconButton>
      ) : null}
    </Box>
  );
});

interface SingleMessageRowProps {
  side: RenderedMessage;
  isSearching: boolean;
  expandedIds: Set<string>;
  onToggleCard: (id: string) => void;
  onFeedback: (id: string, feedback: MessageFeedback | undefined) => void;
  onDelete: (id: string) => void;
}

// Renders a row that contains exactly one message (a user message, or a
// single-model assistant response).
export const SingleMessageRow = memo(function SingleMessageRow({
  side,
  isSearching,
  expandedIds,
  onToggleCard,
  onFeedback,
  onDelete,
}: SingleMessageRowProps): ReactNode {
  return (
    <Box sx={{ flexShrink: 0 }}>
      <MessageSideContent
        side={side}
        isSearching={isSearching}
        expandedIds={expandedIds}
        onToggleCard={onToggleCard}
        onFeedback={onFeedback}
        onDelete={onDelete}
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
  onDelete: (id: string) => void;
}

// Renders one compare pair: an optional "Differs: ..." alert, followed
// by a SplitView with a side content in each column. The per-side model
// chip is no longer rendered here: it is now part of MessageSideContent
// (see the comment there), so it appears uniformly in single and
// compare modes without duplication.
export const ComparePairRow = memo(function ComparePairRow({
  left,
  right,
  diffLabel,
  isSearching,
  expandedIds,
  onToggleCard,
  onFeedback,
  onDelete,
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
          <MessageSideContent
            side={left}
            isSearching={isSearching}
            expandedIds={expandedIds}
            onToggleCard={onToggleCard}
            onFeedback={onFeedback}
            onDelete={onDelete}
          />
        }
        right={
          <MessageSideContent
            side={right}
            isSearching={isSearching}
            expandedIds={expandedIds}
            onToggleCard={onToggleCard}
            onFeedback={onFeedback}
            onDelete={onDelete}
          />
        }
      />
    </Box>
  );
});