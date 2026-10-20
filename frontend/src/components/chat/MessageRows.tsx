// frontend/src/components/chat/MessageRows.tsx
//
// Presentational components for rendering feed rows. Extracted from
// ChatPage.tsx as part of the file-size refactor.
//
// This module owns the visual structure of a single message row and of
// a compare pair row, but it does not own any application state beyond
// the ephemeral inline editor state for user messages. All other state
// (expandedIds, search query, toggle handler, delete handler, copy
// handler, selection mode flag, per-message selected flag, selection
// toggle handler, per-message export trigger, diff mode flag, diff mode
// toggle handler, feedback handler, per-message search force-expanded
// flag and per-message match count) is passed in as props by ChatPage.
//
// The wrapper Box with "flexShrink: 0" is part of each row so the
// single-scroll feed contract continues to hold.
//
// Stage 9 metrics: MessageSideContent renders MessageMetricsBar below
// the response content when the message has finished streaming and has
// metrics attached.
//
// Stage 13 (Final polish and adaptivity): all three exported components
// are wrapped in React.memo.
//
// Regenerate / retry / edit: see the previous version of this file for
// the full contract; behaviour is unchanged.
//
// Search integration (new):
//   - `query` is forwarded to MarkdownContent / HighlightedText so
//     matches are highlighted in place.
//   - `forceExpanded` (a per-side boolean, computed by ChatPage from
//     searchForceExpandedId) tells IdeaCard to expand independently of
//     the user's own expandedIds state.
//   - `matchCount` (a per-side number, computed by ChatPage from the
//     DOM mark distribution) drives the badge rendered on the collapsed
//     IdeaCard header.
//   - The old `isSearching` prop is gone: the search no longer forces
//     every card to expand. Only the search navigator (prev/next)
//     drives per-card expansion, one card at a time.
//
// Copy buttons, navigation rail ids, and the rest of the row-level
// behaviour are unchanged.
//
// Delete button placement (update):
//   - For user messages, Delete stays in the hover-revealed action row
//     next to Copy request / Retry / Edit.
//   - For assistant messages, Delete now lives in the always-visible
//     footer below the response, next to Copy as Markdown and the
//     per-message Export trigger. This groups all assistant-level
//     actions on one line and removes the need for a hover-only
//     destructive control on assistant responses.

import { memo, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Checkbox,
  Chip,
  FormControlLabel,
  IconButton,
  Paper,
  Switch,
  TextField,
  Tooltip,
} from '@mui/material';
import type { ChangeEvent, ReactNode } from 'react';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import ChatMessage from './ChatMessage';
import DiffPlanCard from './DiffPlanCard';
import IdeaCard from './IdeaCard';
import MessageMetricsBar from './MessageMetricsBar';
import PairDiffPanel from './PairDiffPanel';
import SplitView from './SplitView';
import { getModelLabel } from '../../pages/chatPageHelpers';
import type { RenderedMessage } from '../../pages/chatPageHelpers';
import { anchorDomId } from '../../utils/chatNavigation';
import { computePlanHighlights } from '../../utils/diffHighlights';
import type { PlanHighlights } from '../../utils/diffHighlights';
import type { MessageFeedback } from '../../types/chat';

interface MessageSideContentProps {
  side: RenderedMessage;
  // Search query (may be empty). Forwarded to MarkdownContent and
  // HighlightedText for inline highlighting.
  query: string;
  expandedIds: Set<string>;
  onToggleCard: (id: string) => void;
  onDelete: (id: string) => void;
  // Copies the message to the system clipboard. The interpretation of
  // the payload (plain text vs Markdown) is decided by the parent based
  // on the message role.
  onCopy: (id: string) => void;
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
  // of IdeaCard.
  diffHighlights?: PlanHighlights;
  // Whether this message has a paired counterpart in its turn.
  hasPair: boolean;
  // Regenerate handler for assistant messages.
  onRegenerate: (assistantId: string) => void;
  // Retry handler for orphaned user messages (no assistant reply).
  onRetryOrphanedUser: (userId: string) => void;
  // Edit handler for user messages.
  onEditMessage: (userId: string, newText: string) => void;
  // True while any stream is active in the session.
  anyStreaming: boolean;
  // When true, the search navigator is currently targeting this message
  // and wants the card forced open.
  forceExpanded: boolean;
  // Number of search matches inside this message. Drives the badge on
  // a collapsed IdeaCard.
  matchCount: number;
}

// Renders one side of a row. Dispatches on the parsed response kind:
//   - "plan"   -> DiffPlanCard (when diffHighlights is set) or IdeaCard
//   - "answer" -> ChatMessage with content replaced by parsed.text
//   - else     -> ChatMessage with the raw message content
// A model chip is rendered above the content for every assistant
// message that carries a modelId.
export const MessageSideContent = memo(function MessageSideContent({
  side,
  query,
  expandedIds,
  onToggleCard,
  onDelete,
  onCopy,
  onFeedback,
  selectionMode,
  selected,
  onToggleSelected,
  onStartSelectionExport,
  diffHighlights,
  hasPair,
  onRegenerate,
  onRetryOrphanedUser,
  onEditMessage,
  anyStreaming,
  forceExpanded,
  matchCount,
}: MessageSideContentProps): ReactNode {
  const { message, parsed } = side;
  const isUserMessage = message.role === 'user';

  // Inline editor state. Purely local to this component: it is never
  // persisted, never lifted, and reset on every entry into edit mode.
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(message.content);

  const handleStartEdit = (): void => {
    setEditValue(message.content);
    setIsEditing(true);
  };

  const handleCancelEdit = (): void => {
    setEditValue(message.content);
    setIsEditing(false);
  };

  const handleSubmitEdit = (): void => {
    if (editValue.trim().length === 0) {
      return;
    }
    // Exit edit mode synchronously so the UI does not flash the old
    // content while the parent rebuilds the messages array.
    setIsEditing(false);
    onEditMessage(message.id, editValue);
  };

  const handleEditorKeyDown = (
    event: React.KeyboardEvent<HTMLDivElement>,
  ): void => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSubmitEdit();
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      handleCancelEdit();
    }
  };

  let content: ReactNode;
  if (isEditing && isUserMessage) {
    // Inline editor replaces the message bubble.
    content = (
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'flex-end',
          width: '100%',
        }}
      >
        <Paper
          elevation={1}
          sx={{
            px: 2,
            py: 1.5,
            maxWidth: { xs: '90%', sm: '80%' },
            width: '100%',
            bgcolor: 'background.paper',
            color: 'text.primary',
            borderRadius: 2,
            border: 1,
            borderColor: 'divider',
          }}
        >
          <TextField
            value={editValue}
            onChange={(event) => setEditValue(event.target.value)}
            onKeyDown={handleEditorKeyDown}
            multiline
            minRows={1}
            maxRows={10}
            fullWidth
            autoFocus
            variant="standard"
            slotProps={{
              input: { disableUnderline: true },
              htmlInput: {
                'aria-label': 'Edit message',
                style: { whiteSpace: 'pre-wrap' },
              },
            }}
          />
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 1,
              mt: 1,
            }}
          >
            <Button size="small" onClick={handleCancelEdit}>
              Cancel
            </Button>
            <Button
              size="small"
              variant="contained"
              onClick={handleSubmitEdit}
              disabled={anyStreaming || editValue.trim().length === 0}
            >
              Send
            </Button>
          </Box>
        </Paper>
      </Box>
    );
  } else if (parsed?.kind === 'plan') {
    const isExpanded = expandedIds.has(message.id);
    if (diffHighlights) {
      content = (
        <DiffPlanCard
          plan={parsed}
          highlights={diffHighlights}
          expanded={isExpanded || forceExpanded}
          onToggle={() => onToggleCard(message.id)}
        />
      );
    } else {
      content = (
        <IdeaCard
          plan={parsed}
          expanded={isExpanded}
          forceExpanded={forceExpanded}
          matchCount={matchCount}
          query={query}
          messageId={message.id}
          onToggle={() => onToggleCard(message.id)}
        />
      );
    }
  } else if (parsed?.kind === 'answer') {
    content = (
      <ChatMessage
        message={{ ...message, content: parsed.text }}
        query={query}
      />
    );
  } else {
    content = <ChatMessage message={message} query={query} />;
  }

  const metrics = message.metrics;
  const showMetrics =
    message.role === 'assistant' &&
    !message.isStreaming &&
    metrics !== undefined;

  const showModelChip =
    message.role === 'assistant' && Boolean(message.modelId);

  // Delete button placement: user messages keep Delete in the hover
  // action row; assistant messages render it in the always-visible
  // footer alongside Copy as Markdown and the per-message Export
  // trigger.
  const showUserDeleteButton =
    isUserMessage && !message.isStreaming && !selectionMode && !isEditing;

  const showAssistantDeleteButton =
    message.role === 'assistant' &&
    !message.isStreaming &&
    !selectionMode;

  const showEditButton =
    isUserMessage &&
    message.content.trim().length > 0 &&
    !selectionMode &&
    !isEditing;

  const showRetryButton =
    isUserMessage &&
    !hasPair &&
    !selectionMode &&
    !isEditing;

  const showCopyRequestButton =
    isUserMessage &&
    message.content.length > 0 &&
    !selectionMode &&
    !isEditing;

  const showAssistantFooter =
    message.role === 'assistant' &&
    !message.isStreaming &&
    !selectionMode;

  const showActionRow =
    showUserDeleteButton ||
    showEditButton ||
    showRetryButton ||
    showCopyRequestButton;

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
          '&:hover .msg-action-row': { opacity: 1 },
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
            onRegenerate={
              message.role === 'assistant'
                ? () => onRegenerate(message.id)
                : undefined
            }
            canRegenerate={hasPair && !anyStreaming}
          />
        ) : null}
        {showAssistantFooter ? (
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 0.5,
              mt: 0.5,
            }}
          >
            <Tooltip title="Copy as Markdown">
              <IconButton
                size="small"
                onClick={() => onCopy(message.id)}
                aria-label="Copy as Markdown"
              >
                <ContentCopyOutlinedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Export this message">
              <IconButton
                size="small"
                onClick={() => onStartSelectionExport(message.id)}
                aria-label="Export this message"
              >
                <DownloadOutlinedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            {showAssistantDeleteButton ? (
              <Tooltip title="Delete message">
                <IconButton
                  size="small"
                  onClick={() => onDelete(message.id)}
                  aria-label="Delete message"
                >
                  <DeleteOutlinedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            ) : null}
          </Box>
        ) : null}
        {showActionRow ? (
          <Box
            className="msg-action-row"
            sx={{
              position: 'absolute',
              top: 0,
              right: 0,
              display: 'flex',
              gap: 0.5,
              opacity: 0,
              transition: 'opacity 0.15s',
              zIndex: 2,
            }}
          >
            {showCopyRequestButton ? (
              <Tooltip title="Copy request">
                <IconButton
                  size="small"
                  onClick={() => onCopy(message.id)}
                  aria-label="Copy request"
                >
                  <ContentCopyOutlinedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            ) : null}
            {showRetryButton ? (
              <Tooltip
                title={
                  anyStreaming
                    ? 'Wait for the current response'
                    : 'Generate response'
                }
              >
                <span>
                  <IconButton
                    size="small"
                    onClick={() => onRetryOrphanedUser(message.id)}
                    disabled={anyStreaming}
                    aria-label="Generate response"
                  >
                    <RefreshOutlinedIcon fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
            ) : null}
            {showEditButton ? (
              <Tooltip
                title={
                  anyStreaming ? 'Wait for the current response' : 'Edit message'
                }
              >
                <span>
                  <IconButton
                    size="small"
                    onClick={handleStartEdit}
                    disabled={anyStreaming}
                    aria-label="Edit message"
                  >
                    <EditOutlinedIcon fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
            ) : null}
            {showUserDeleteButton ? (
              <Tooltip title="Delete message">
                <IconButton
                  size="small"
                  onClick={() => onDelete(message.id)}
                  aria-label="Delete message"
                >
                  <DeleteOutlinedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            ) : null}
          </Box>
        ) : null}
      </Box>
    </Box>
  );
});

interface SingleMessageRowProps {
  side: RenderedMessage;
  query: string;
  expandedIds: Set<string>;
  onToggleCard: (id: string) => void;
  onDelete: (id: string) => void;
  onCopy: (id: string) => void;
  onFeedback: (id: string, feedback: MessageFeedback | undefined) => void;
  selectionMode: boolean;
  selected: boolean;
  onToggleSelected: (id: string) => void;
  onStartSelectionExport: (id: string) => void;
  hasPair: boolean;
  onRegenerate: (assistantId: string) => void;
  onRetryOrphanedUser: (userId: string) => void;
  onEditMessage: (userId: string, newText: string) => void;
  anyStreaming: boolean;
  forceExpanded: boolean;
  matchCount: number;
}

// Renders a row that contains exactly one message.
// The outer Box carries the navigation-rail DOM id for this message.
export const SingleMessageRow = memo(function SingleMessageRow({
  side,
  query,
  expandedIds,
  onToggleCard,
  onDelete,
  onCopy,
  onFeedback,
  selectionMode,
  selected,
  onToggleSelected,
  onStartSelectionExport,
  hasPair,
  onRegenerate,
  onRetryOrphanedUser,
  onEditMessage,
  anyStreaming,
  forceExpanded,
  matchCount,
}: SingleMessageRowProps): ReactNode {
  return (
    <Box
      id={anchorDomId(side.message.id)}
      sx={{
        flexShrink: 0,
        scrollMarginTop: '8px',
      }}
    >
      <MessageSideContent
        side={side}
        query={query}
        expandedIds={expandedIds}
        onToggleCard={onToggleCard}
        onDelete={onDelete}
        onCopy={onCopy}
        onFeedback={onFeedback}
        selectionMode={selectionMode}
        selected={selected}
        onToggleSelected={onToggleSelected}
        onStartSelectionExport={onStartSelectionExport}
        hasPair={hasPair}
        onRegenerate={onRegenerate}
        onRetryOrphanedUser={onRetryOrphanedUser}
        onEditMessage={onEditMessage}
        anyStreaming={anyStreaming}
        forceExpanded={forceExpanded}
        matchCount={matchCount}
      />
    </Box>
  );
});

interface ComparePairRowProps {
  left: RenderedMessage;
  right: RenderedMessage;
  query: string;
  expandedIds: Set<string>;
  onToggleCard: (id: string) => void;
  onDelete: (id: string) => void;
  onCopy: (id: string) => void;
  onFeedback: (id: string, feedback: MessageFeedback | undefined) => void;
  selectionMode: boolean;
  leftSelected: boolean;
  rightSelected: boolean;
  onToggleSelected: (id: string) => void;
  onStartSelectionExport: (id: string) => void;
  diffModeEnabled: boolean;
  onToggleDiffMode: (pairId: string) => void;
  leftHasPair: boolean;
  rightHasPair: boolean;
  onRegenerate: (assistantId: string) => void;
  onRetryOrphanedUser: (userId: string) => void;
  onEditMessage: (userId: string, newText: string) => void;
  anyStreaming: boolean;
  leftForceExpanded: boolean;
  rightForceExpanded: boolean;
  leftMatchCount: number;
  rightMatchCount: number;
}

// Renders one compare pair.
export const ComparePairRow = memo(function ComparePairRow({
  left,
  right,
  query,
  expandedIds,
  onToggleCard,
  onDelete,
  onCopy,
  onFeedback,
  selectionMode,
  leftSelected,
  rightSelected,
  onToggleSelected,
  onStartSelectionExport,
  diffModeEnabled,
  onToggleDiffMode,
  leftHasPair,
  rightHasPair,
  onRegenerate,
  onRetryOrphanedUser,
  onEditMessage,
  anyStreaming,
  leftForceExpanded,
  rightForceExpanded,
  leftMatchCount,
  rightMatchCount,
}: ComparePairRowProps): ReactNode {
  const pairReady = !left.message.isStreaming && !right.message.isStreaming;

  const pairId =
    left.message.comparePairId ?? right.message.comparePairId ?? '';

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
    <Box
      id={anchorDomId(left.message.id)}
      sx={{
        flexShrink: 0,
        scrollMarginTop: '8px',
      }}
    >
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
            query={query}
            expandedIds={expandedIds}
            onToggleCard={onToggleCard}
            onDelete={onDelete}
            onCopy={onCopy}
            onFeedback={onFeedback}
            selectionMode={selectionMode}
            selected={leftSelected}
            onToggleSelected={onToggleSelected}
            onStartSelectionExport={onStartSelectionExport}
            diffHighlights={highlights?.left}
            hasPair={leftHasPair}
            onRegenerate={onRegenerate}
            onRetryOrphanedUser={onRetryOrphanedUser}
            onEditMessage={onEditMessage}
            anyStreaming={anyStreaming}
            forceExpanded={leftForceExpanded}
            matchCount={leftMatchCount}
          />
        }
        right={
          <MessageSideContent
            side={right}
            query={query}
            expandedIds={expandedIds}
            onToggleCard={onToggleCard}
            onDelete={onDelete}
            onCopy={onCopy}
            onFeedback={onFeedback}
            selectionMode={selectionMode}
            selected={rightSelected}
            onToggleSelected={onToggleSelected}
            onStartSelectionExport={onStartSelectionExport}
            diffHighlights={highlights?.right}
            hasPair={rightHasPair}
            onRegenerate={onRegenerate}
            onRetryOrphanedUser={onRetryOrphanedUser}
            onEditMessage={onEditMessage}
            anyStreaming={anyStreaming}
            forceExpanded={rightForceExpanded}
            matchCount={rightMatchCount}
          />
        }
      />
    </Box>
  );
});