// frontend/src/components/chat/MessageRows.tsx
//
// Presentational components for rendering feed rows. Extracted from
// ChatPage.tsx as part of the file-size refactor.
//
// This module owns the visual structure of a single message row and of
// a compare pair row, but it does not own any application state. All
// state (expandedIds, search query flag, toggle handler, delete handler,
// selection mode flag, per-message selected flag, selection toggle
// handler, per-message export trigger, diff mode flag, diff mode toggle
// handler, feedback handler) is passed in as props by ChatPage.
//
// The wrapper Box with "flexShrink: 0" is part of each row so the
// single-scroll feed contract continues to hold: an expanded card grows
// to its natural height, pushes the surrounding messages down, and
// never gets compressed by the column flex container. MUI's Card sets
// "overflow: hidden" by default, which would otherwise resolve its
// automatic minimum height to 0 inside a column flex parent.
//
// Stage 9 metrics: MessageSideContent renders MessageMetricsBar below
// the response content when the message has finished streaming and has
// metrics attached.
//
// Stage 13 (Final polish and adaptivity):
//   - All three exported components are wrapped in React.memo. The
//     ChatPage orchestrator recreates these rows only when the messages
//     array actually changes (renderedMessages is memoized on
//     [messages]), so memoization here reliably skips re-renders
//     triggered by unrelated state changes.
//
// Post-Stage 13 additions:
//   - The model chip lives inside MessageSideContent, so the label
//     appears uniformly above every assistant response.
//   - Each message row has a small delete icon in the top-right corner,
//     revealed on hover. It is hidden while the message is still
//     streaming and while the app is in selection mode.
//
// Feedback (thumbs up / thumbs down):
//   - MessageMetricsBar renders a pair of thumbs up / thumbs down
//     buttons below every finished assistant response. The rating is
//     stored in UIMessage.feedback and is controlled by ChatPage via
//     the onFeedback callback that is threaded down through every row
//     component in this module.
//
// Selection mode:
//   - In selection mode a circular checkbox appears on the left of each
//     message side, and the content shifts right to make room. Both
//     user messages and assistant responses are selectable.
//   - Each assistant side also shows a compact per-message export
//     trigger (a small IconButton with the download icon) below the
//     response content. Clicking it enters selection mode with only
//     that message pre-selected.
//   - The delete button and the per-message export trigger are hidden
//     while selection mode is active: the only actions available in
//     that mode are toggling the checkbox, using the header's Back
//     button, or triggering the transformed Export button.
//
// Diff mode:
//   - ComparePairRow hosts a compact "Diff mode" switch that toggles
//     the per-pair diff mode. When enabled for a pair, PairDiffPanel is
//     rendered above the SplitView and each plan side is rendered with
//     inline highlighting (DiffPlanCard).
//   - The diff-mode state is owned by ChatPage (a Set<string> of
//     comparePairId values) and threaded down as two props. This module
//     remains a pure presentational layer.

import { memo, useMemo } from 'react';
import {
  Box,
  Checkbox,
  Chip,
  FormControlLabel,
  IconButton,
  Switch,
  Tooltip,
} from '@mui/material';
import type { ChangeEvent, ReactNode } from 'react';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import ChatMessage from './ChatMessage';
import DiffPlanCard from './DiffPlanCard';
import IdeaCard from './IdeaCard';
import MessageMetricsBar from './MessageMetricsBar';
import PairDiffPanel from './PairDiffPanel';
import SplitView from './SplitView';
import { getModelLabel } from '../../pages/chatPageHelpers';
import type { RenderedMessage } from '../../pages/chatPageHelpers';
import { computePlanHighlights } from '../../utils/diffHighlights';
import type { PlanHighlights } from '../../utils/diffHighlights';
import type { MessageFeedback } from '../../types/chat';

interface MessageSideContentProps {
  side: RenderedMessage;
  isSearching: boolean;
  expandedIds: Set<string>;
  onToggleCard: (id: string) => void;
  onDelete: (id: string) => void;
  // Feedback: forwards a per-message rating change to ChatPage.
  // Internal values are 'saved' (thumbs up), 'dismissed' (thumbs down)
  // and undefined (no rating).
  onFeedback: (id: string, feedback: MessageFeedback | undefined) => void;
  // Selection mode additions. When selectionMode is false, the checkbox
  // is not rendered and the message content is not shifted.
  selectionMode: boolean;
  selected: boolean;
  onToggleSelected: (id: string) => void;
  onStartSelectionExport: (id: string) => void;
  // Optional. When provided, and the parsed response is a "plan", the
  // plan is rendered via DiffPlanCard (with inline highlighting) instead
  // of IdeaCard. Undefined for single-mode rows and for compare pairs
  // whose diff mode is off.
  diffHighlights?: PlanHighlights;
}

// Renders one side of a row (either a single message or one half of a
// compare pair). Dispatches on the parsed response kind:
//   - "plan"   -> DiffPlanCard (when diffHighlights is set) or IdeaCard
//   - "answer" -> ChatMessage with content replaced by parsed.text
//   - else     -> ChatMessage with the raw message content
// When the message is a finished assistant response with metrics, a
// compact MessageMetricsBar is rendered below the content.
// A model chip is rendered above the content for every assistant
// message that carries a modelId.
// In selection mode a circular checkbox appears on the left of the
// content, and the content shifts right. A per-message export trigger
// is rendered below every finished assistant response unless the app is
// already in selection mode.
export const MessageSideContent = memo(function MessageSideContent({
  side,
  isSearching,
  expandedIds,
  onToggleCard,
  onDelete,
  onFeedback,
  selectionMode,
  selected,
  onToggleSelected,
  onStartSelectionExport,
  diffHighlights,
}: MessageSideContentProps): ReactNode {
  const { message, parsed } = side;

  let content: ReactNode;
  if (parsed?.kind === 'plan') {
    const isExpanded = isSearching || expandedIds.has(message.id);
    if (diffHighlights) {
      content = (
        <DiffPlanCard
          plan={parsed}
          highlights={diffHighlights}
          expanded={isExpanded}
          onToggle={() => onToggleCard(message.id)}
        />
      );
    } else {
      content = (
        <IdeaCard
          plan={parsed}
          expanded={isExpanded}
          onToggle={() => onToggleCard(message.id)}
        />
      );
    }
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

  const showModelChip =
    message.role === 'assistant' && Boolean(message.modelId);

  // The delete button is hidden while the message is still streaming and
  // while selection mode is active.
  const showDeleteButton = !message.isStreaming && !selectionMode;

  // The per-message export trigger is shown only on finished assistant
  // responses, and only outside selection mode.
  const showExportButton =
    message.role === 'assistant' &&
    !message.isStreaming &&
    !selectionMode;

  return (
    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
      {selectionMode ? (
        <Checkbox
          size="small"
          checked={selected}
          onChange={() => onToggleSelected(message.id)}
          slotProps={{ input: { 'aria-label': 'Select message' } }}
          sx={{ mt: 0.5, ml: -0.5 }}
        />
      ) : null}
      <Box
        sx={{
          position: 'relative',
          flex: 1,
          minWidth: 0,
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
            onFeedback={(feedback) => onFeedback(message.id, feedback)}
          />
        ) : null}
        {showExportButton ? (
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 0.5 }}>
            <Tooltip title="Export this message">
              <IconButton
                size="small"
                onClick={() => onStartSelectionExport(message.id)}
                aria-label="Export this message"
              >
                <DownloadOutlinedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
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
    </Box>
  );
});

interface SingleMessageRowProps {
  side: RenderedMessage;
  isSearching: boolean;
  expandedIds: Set<string>;
  onToggleCard: (id: string) => void;
  onDelete: (id: string) => void;
  onFeedback: (id: string, feedback: MessageFeedback | undefined) => void;
  selectionMode: boolean;
  selected: boolean;
  onToggleSelected: (id: string) => void;
  onStartSelectionExport: (id: string) => void;
}

// Renders a row that contains exactly one message (a user message, or a
// single-model assistant response). Diff mode is not applicable to
// single rows, so no diffHighlights prop is threaded here.
export const SingleMessageRow = memo(function SingleMessageRow({
  side,
  isSearching,
  expandedIds,
  onToggleCard,
  onDelete,
  onFeedback,
  selectionMode,
  selected,
  onToggleSelected,
  onStartSelectionExport,
}: SingleMessageRowProps): ReactNode {
  return (
    <Box sx={{ flexShrink: 0 }}>
      <MessageSideContent
        side={side}
        isSearching={isSearching}
        expandedIds={expandedIds}
        onToggleCard={onToggleCard}
        onDelete={onDelete}
        onFeedback={onFeedback}
        selectionMode={selectionMode}
        selected={selected}
        onToggleSelected={onToggleSelected}
        onStartSelectionExport={onStartSelectionExport}
      />
    </Box>
  );
});

interface ComparePairRowProps {
  left: RenderedMessage;
  right: RenderedMessage;
  isSearching: boolean;
  expandedIds: Set<string>;
  onToggleCard: (id: string) => void;
  onDelete: (id: string) => void;
  onFeedback: (id: string, feedback: MessageFeedback | undefined) => void;
  selectionMode: boolean;
  leftSelected: boolean;
  rightSelected: boolean;
  onToggleSelected: (id: string) => void;
  onStartSelectionExport: (id: string) => void;
  // Diff mode for this specific compare pair.
  diffModeEnabled: boolean;
  onToggleDiffMode: (pairId: string) => void;
}

// Renders one compare pair. The header row contains the diff-mode
// switch. When diff mode is on for this pair, a PairDiffPanel is
// rendered above the SplitView and each plan side is rendered with
// inline highlighting (DiffPlanCard). The per-side model chip lives
// inside MessageSideContent, so both columns show it uniformly.
//
// Selection mode: each side carries its own checkbox and its own
// per-message export trigger. Both sides of a pair can be selected
// independently.
export const ComparePairRow = memo(function ComparePairRow({
  left,
  right,
  isSearching,
  expandedIds,
  onToggleCard,
  onDelete,
  onFeedback,
  selectionMode,
  leftSelected,
  rightSelected,
  onToggleSelected,
  onStartSelectionExport,
  diffModeEnabled,
  onToggleDiffMode,
}: ComparePairRowProps): ReactNode {
  // A pair is "ready" for diff inspection only when neither side is
  // still streaming. While a stream is in flight the toggle is disabled
  // and the panel / highlighting are not computed.
  const pairReady = !left.message.isStreaming && !right.message.isStreaming;

  // Both sides of a compare pair share the same comparePairId; fall back
  // to the right side just in case, and to an empty string as a last
  // resort (the toggle is then a no-op).
  const pairId =
    left.message.comparePairId ?? right.message.comparePairId ?? '';

  // Compute the per-side highlight maps only when diff mode is actually
  // on for this pair, the pair has finished streaming, and both sides
  // parsed as "plan" responses. Otherwise highlighting is not
  // applicable and we bail out early to avoid wasted work.
  const highlights = useMemo<{
    left: PlanHighlights;
    right: PlanHighlights;
  } | null>(() => {
    if (!diffModeEnabled || !pairReady) {
      return null;
    }
    if (left.parsed?.kind !== 'plan' || right.parsed?.kind !== 'plan') {
      return null;
    }
    return {
      left: computePlanHighlights(left.parsed, right.parsed),
      right: computePlanHighlights(right.parsed, left.parsed),
    };
  }, [diffModeEnabled, pairReady, left, right]);

  const handleDiffToggle = (
    _event: ChangeEvent<HTMLInputElement>,
    checked: boolean,
  ): void => {
    if (!pairId) {
      return;
    }
    if (checked === diffModeEnabled) {
      return;
    }
    onToggleDiffMode(pairId);
  };

  return (
    <Box sx={{ flexShrink: 0 }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          mb: 1,
          flexWrap: 'wrap',
        }}
      >
        <FormControlLabel
          control={
            <Switch
              size="small"
              checked={diffModeEnabled}
              onChange={handleDiffToggle}
              disabled={!pairReady}
            />
          }
          label="Diff mode"
        />
      </Box>

      {diffModeEnabled && pairReady ? (
        <PairDiffPanel left={left} right={right} />
      ) : null}

      <SplitView
        left={
          <MessageSideContent
            side={left}
            isSearching={isSearching}
            expandedIds={expandedIds}
            onToggleCard={onToggleCard}
            onDelete={onDelete}
            onFeedback={onFeedback}
            selectionMode={selectionMode}
            selected={leftSelected}
            onToggleSelected={onToggleSelected}
            onStartSelectionExport={onStartSelectionExport}
            diffHighlights={highlights?.left}
          />
        }
        right={
          <MessageSideContent
            side={right}
            isSearching={isSearching}
            expandedIds={expandedIds}
            onToggleCard={onToggleCard}
            onDelete={onDelete}
            onFeedback={onFeedback}
            selectionMode={selectionMode}
            selected={rightSelected}
            onToggleSelected={onToggleSelected}
            onStartSelectionExport={onStartSelectionExport}
            diffHighlights={highlights?.right}
          />
        }
      />
    </Box>
  );
});