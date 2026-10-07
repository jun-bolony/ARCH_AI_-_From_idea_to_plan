// frontend/src/components/chat/MessageRows.tsx
//
// Presentational components for rendering feed rows. Extracted from
// ChatPage.tsx as part of the file-size refactor.
//
// This module owns the visual structure of a single message row and of
// a compare pair row, but it does not own any application state beyond
// the ephemeral inline editor state for user messages. All other state
// (expandedIds, search query flag, toggle handler, delete handler,
// copy handler, selection mode flag, per-message selected flag,
// selection toggle handler, per-message export trigger, diff mode flag,
// diff mode toggle handler, feedback handler) is passed in as props by
// ChatPage.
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
//   - All three exported components are wrapped in React.memo.
//
// Regenerate / retry / edit (post-Stage 15):
//   - Assistant rows render a Regenerate button inside MessageMetricsBar
//     (via the onRegenerate / canRegenerate props). The button is
//     disabled when the assistant has no paired user request
//     (hasPair === false), i.e. when its turn contains no user message.
//   - Orphaned user messages (a user with no assistant reply) render a
//     Retry button in the top-right action row, next to Delete. Clicking
//     it starts a new stream that creates a fresh assistant response.
//   - User messages render an Edit button in the same action row. Clicking
//     it replaces the message bubble with an inline TextField; Enter or
//     the Send button submits the edit (Enter / Shift+Enter / Escape
//     semantics match ChatInput). Submitting triggers a full replacement
//     of the paired assistant(s) with fresh streaming placeholders.
//   - All three action buttons (Retry, Edit, Regenerate) are disabled
//     while any stream is active (anyStreaming === true), because each
//     of them would start a new stream that conflicts with the in-flight
//     one. Delete remains enabled: it is a purely local removal that
//     does not touch the streaming pipeline.
//   - The inline editor owns its own state (isEditing, editValue). It is
//     never persisted and never lifted into ChatPage.
//
// Copy buttons:
//   - User messages render a "Copy request" action inside the hover
//     action row. It copies the raw user content as plain text.
//   - Finished assistant messages render a "Copy as Markdown" action in
//     the same bottom row as the per-message export trigger. The
//     Markdown rendering is produced by the parent (ChatPage) via
//     normalizeAssistantContentForHistory; this module only forwards the
//     click through onCopy(id).
//
// Navigation rail (chatNavigation):
//   - Each top-level row wrapper carries a stable DOM id derived from
//     the message id via anchorDomId(). ChatNavRail uses these ids to
//     scroll the feed and to track the active marker. The ids are the
//     only contract between this module and the rail.
//   - scrollMarginTop provides a small breathing gap when a row is
//     scrolled to the top of the feed by the rail.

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
  isSearching: boolean;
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
  // Whether this message has a paired counterpart in its turn:
  //   - for an assistant message: a user request exists
  //   - for a user message: at least one assistant reply exists
  // Computed by ChatPage from the conversation-turn structure.
  hasPair: boolean;
  // Regenerate handler for assistant messages. The regenerate button is
  // rendered inside MessageMetricsBar and disabled when hasPair is false
  // or when anyStreaming is true.
  onRegenerate: (assistantId: string) => void;
  // Retry handler for orphaned user messages (no assistant reply).
  onRetryOrphanedUser: (userId: string) => void;
  // Edit handler for user messages. Receives the raw (untrimmed) new
  // text; ChatPage trims and validates.
  onEditMessage: (userId: string, newText: string) => void;
  // True while any stream is active in the session. Disables Regenerate,
  // Retry and Edit but leaves Delete and the inline editor rendering
  // intact.
  anyStreaming: boolean;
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
// A copy button is rendered for every user request (in the hover action
// row, alongside Edit / Delete / Retry) and for every finished assistant
// response (in the bottom row, alongside the export trigger).
//
// Inline edit (user only): clicking the Edit icon swaps the message
// bubble for a TextField with Cancel / Send buttons. Escape cancels,
// Enter sends, Shift+Enter inserts a newline. Sending invokes
// onEditMessage; the parent then replaces the assistant reply(ies) with
// fresh streaming placeholders.
export const MessageSideContent = memo(function MessageSideContent({
  side,
  isSearching,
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
    // Inline editor replaces the message bubble. Styling mirrors the
    // user bubble's layout (right-aligned Paper) but uses the default
    // surface color for legibility of the TextField.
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

  // Delete stays available while anyStreaming is true: it is a purely
  // local removal that does not start or cancel a stream. It is hidden
  // while this message is streaming and while selection mode is active.
  const showDeleteButton =
    !message.isStreaming && !selectionMode && !isEditing;

  // Edit is available only for user messages with non-empty content.
  const showEditButton =
    isUserMessage &&
    message.content.trim().length > 0 &&
    !selectionMode &&
    !isEditing;

  // Retry is available only for orphaned user messages (no assistant
  // reply in the same turn).
  const showRetryButton =
    isUserMessage &&
    !hasPair &&
    !selectionMode &&
    !isEditing;

  // Copy for user requests: rendered in the hover action row.
  const showCopyRequestButton =
    isUserMessage &&
    message.content.length > 0 &&
    !selectionMode &&
    !isEditing;

  // The assistant footer row hosts both the copy-as-Markdown trigger and
  // the per-message export trigger. It is shown for every finished
  // assistant response and hidden in selection mode.
  const showAssistantFooter =
    message.role === 'assistant' &&
    !message.isStreaming &&
    !selectionMode;

  const showActionRow =
    showDeleteButton ||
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
            {showDeleteButton ? (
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
  isSearching: boolean;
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
}

// Renders a row that contains exactly one message (a user message, or a
// single-model assistant response). Diff mode is not applicable to
// single rows, so no diffHighlights prop is threaded here.
//
// The outer Box carries the navigation-rail DOM id for this message.
export const SingleMessageRow = memo(function SingleMessageRow({
  side,
  isSearching,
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
        isSearching={isSearching}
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
  onCopy: (id: string) => void;
  onFeedback: (id: string, feedback: MessageFeedback | undefined) => void;
  selectionMode: boolean;
  leftSelected: boolean;
  rightSelected: boolean;
  onToggleSelected: (id: string) => void;
  onStartSelectionExport: (id: string) => void;
  diffModeEnabled: boolean;
  onToggleDiffMode: (pairId: string) => void;
  // Per-side hasPair flags. Both sides of a compare pair share the same
  // turn, so in practice leftHasPair === rightHasPair. They are kept
  // separate to leave room for future divergence (e.g. orphaned halves).
  leftHasPair: boolean;
  rightHasPair: boolean;
  onRegenerate: (assistantId: string) => void;
  onRetryOrphanedUser: (userId: string) => void;
  onEditMessage: (userId: string, newText: string) => void;
  anyStreaming: boolean;
}

// Renders one compare pair. The header row contains the diff-mode
// switch. When diff mode is on for this pair, a PairDiffPanel is
// rendered above the SplitView and each plan side is rendered with
// inline highlighting (DiffPlanCard).
//
// Selection mode: each side carries its own checkbox and its own
// per-message export trigger. Both sides of a pair can be selected
// independently.
//
// Regenerate: each side independently exposes the regenerate button in
// its own MessageMetricsBar. Regenerating one side does not touch the
// other; the pair remains linked by comparePairId because the message
// id (and hence the pair membership) is preserved.
export const ComparePairRow = memo(function ComparePairRow({
  left,
  right,
  isSearching,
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
  // parsed as "plan" responses.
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
            isSearching={isSearching}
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
          />
        }
        right={
          <MessageSideContent
            side={right}
            isSearching={isSearching}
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
          />
        }
      />
    </Box>
  );
});