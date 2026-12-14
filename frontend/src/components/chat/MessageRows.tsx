// frontend/src/components/chat/MessageRows.tsx
//
// Presentational components for rendering feed rows. Extracted from
// ChatPage.tsx as part of the file-size refactor.
//
// This module owns the visual structure of a single message row and of
// a compare pair row, but it does not own any application state beyond
// the ephemeral inline editor state for user messages. All other state
// (expandedIds, horizontalExpandedIds, search query, toggle handler, delete
// handler, copy handler, selection mode flag, per-message selected flag,
// selection toggle handler, per-message export trigger, diff mode flag,
// diff mode toggle handler, feedback handler, per-message search
// force-expanded flag and per-message match count) is passed in as props
// by ChatPage.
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
// v0.18.2: assistant model chips use a dedicated translucent navy surface.
//
// Regenerate / retry / edit: behaviour is unchanged.
//
// Search integration:
//   - `query` is forwarded to MarkdownContent / HighlightedText so
//     matches are highlighted in place.
//   - `forceExpanded` tells IdeaCard to expand independently of the
//     user's own expandedIds state.
//   - `matchCount` drives the badge on a collapsed IdeaCard header.
//
// Card expansion modes:
//   - `expandedIds` tracks vertical expansion.
//   - `horizontalExpandedIds` tracks horizontal expansion.
//   - The parent guarantees that a message id cannot exist in both sets.
//   - Horizontal cards receive a wider parent constraint (up to 1000px).
//
// Layout refinement:
//   - Standalone structured plan cards are centered and capped at 430px
//     in the default mode and 1000px in horizontal mode.
//   - Compare plan cards align toward the shared column boundary on md+
//     while remaining centered when the responsive layout stacks on xs.
//   - Assistant model chips are centered within their corresponding content.
//   - Assistant Markdown answers use exactly 80% of the available central
//     content column and keep their text left-aligned.
//   - MessageMetricsBar follows the corresponding assistant content width.
//   - User-message bubbles keep their existing responsive width limits.
//   - User-message action buttons (Copy / Retry / Edit / Delete) are
//     rendered under the message body (normal document flow) and become
//     visible on hover of the parent row.
// v0.18.19: Diff mode uses a state-colored icon button with a tooltip.
// v0.18.17: User-message action buttons use compact 20px targets with
// 14px icons. Plan responses expose the per-message diagram action.
//   - Assistant action groups stay hidden until the answer area (including
//     a small surrounding hit area) is hovered or receives keyboard focus
//     on desktop; narrow screens expose the compact action menu directly.
//     Session metrics remain visible independently of those action groups.
//
// Assistant width ownership:
//   - MessageSideContent applies separate width constraints to plan cards
//     and Markdown answers, including compare and diff-mode plan cards.
//   - ChatMessage fills its parent for assistant messages; user bubbles
//     retain their own maxWidth rules.

import { memo, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Checkbox,
  Chip,
  IconButton,
  Paper,
  TextField,
  Tooltip,
} from '@mui/material';
import type { ReactNode } from 'react';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import DifferenceOutlinedIcon from '@mui/icons-material/DifferenceOutlined';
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
import type { MessageFeedback, ProjectPlan } from '../../types/chat';
import { GLASS_SURFACE_OPACITY, glassBackdropSx } from '../../styles/glass';
import { useLanguage } from '../../context/LanguageContext';

type CardExpansionMode = 'vertical' | 'horizontal';
type ToggleCardHandler = (id: string, mode?: CardExpansionMode) => void;

const compactUserActionButtonSx = {
  p: '3px',
  '& .MuiSvgIcon-root': {
    fontSize: '20px',
  },
};

interface MessageSideContentProps {
  side: RenderedMessage;
  query: string;
  expandedIds: Set<string>;
  horizontalExpandedIds: Set<string>;
  onToggleCard: ToggleCardHandler;
  onDelete: (id: string) => void;
  onCopy: (id: string) => void;
  onFeedback: (id: string, feedback: MessageFeedback | undefined) => void;
  selectionMode: boolean;
  selected: boolean;
  onToggleSelected: (id: string) => void;
  onStartSelectionExport: (id: string) => void;
  onOpenDiagram: (plan: ProjectPlan) => void;
  diffHighlights?: PlanHighlights;
  hasPair: boolean;
  onRegenerate: (assistantId: string) => void;
  onRetryOrphanedUser: (userId: string) => void;
  onEditMessage: (userId: string, newText: string) => void;
  anyStreaming: boolean;
  forceExpanded: boolean;
  matchCount: number;
  planAlignment?: 'center' | 'start' | 'end';
}

export const MessageSideContent = memo(function MessageSideContent({
  side,
  query,
  expandedIds,
  horizontalExpandedIds,
  onToggleCard,
  onDelete,
  onCopy,
  onFeedback,
  selectionMode,
  selected,
  onToggleSelected,
  onStartSelectionExport,
  onOpenDiagram,
  diffHighlights,
  hasPair,
  onRegenerate,
  onRetryOrphanedUser,
  onEditMessage,
  anyStreaming,
  forceExpanded,
  matchCount,
  planAlignment = 'center',
}: MessageSideContentProps): ReactNode {
  const { t } = useLanguage();
  const { message, parsed } = side;
  const isUserMessage = message.role === 'user';
  const isHorizontalExpanded = horizontalExpandedIds.has(message.id);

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
                'aria-label': t('chat.editMessage'),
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
              {t('common.cancel')}
            </Button>
            <Button
              size="small"
              variant="contained"
              onClick={handleSubmitEdit}
              disabled={anyStreaming || editValue.trim().length === 0}
            >
              {t('common.send')}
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
          expanded={isExpanded || isHorizontalExpanded || forceExpanded}
          onToggle={() => onToggleCard(message.id, 'vertical')}
        />
      );
    } else {
      content = (
        <IdeaCard
          plan={parsed}
          expanded={isExpanded}
          horizontalExpanded={isHorizontalExpanded}
          forceExpanded={forceExpanded}
          matchCount={matchCount}
          query={query}
          messageId={message.id}
          onToggle={() => onToggleCard(message.id, 'vertical')}
          onToggleHorizontal={() => onToggleCard(message.id, 'horizontal')}
        />
      );
    }
  } else if (parsed?.kind === 'answer') {
    // Parent owns the width constraint; ChatMessage fills it.
    content = (
      <ChatMessage
        message={{ ...message, content: parsed.text }}
        query={query}
      />
    );
  } else {
    // Unparsed / fallback Markdown – same treatment as answers.
    content = <ChatMessage message={message} query={query} />;
  }

  const metrics = message.metrics;
  const showMetrics =
    message.role === 'assistant' &&
    !message.isStreaming &&
    metrics !== undefined;

  const showModelChip =
    message.role === 'assistant' && Boolean(message.modelId);

  const showUserDeleteButton =
    isUserMessage && !message.isStreaming && !selectionMode && !isEditing;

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

  const showActionRow =
    showUserDeleteButton ||
    showEditButton ||
    showRetryButton ||
    showCopyRequestButton;

  const isPlanCard = parsed?.kind === 'plan';
  const planAlignmentSx =
    planAlignment === 'end'
      ? {
          ml: { xs: 'auto', md: 'auto' },
          mr: { xs: 'auto', md: 0 },
        }
      : planAlignment === 'start'
        ? {
            ml: { xs: 'auto', md: 0 },
            mr: { xs: 'auto', md: 'auto' },
          }
        : { mx: 'auto' };

  const contentWidthSx =
    message.role === 'assistant'
      ? isPlanCard
        ? {
            width: '100%',
            maxWidth: isHorizontalExpanded && !diffHighlights ? 1000 : 430,
            transition: query.trim()
              ? 'none'
              : 'max-width 500ms ease',
            ...planAlignmentSx,
          }
        : {
            width: { xs: '100%', sm: '80%' },
            mx: 'auto',
            textAlign: 'left',
          }
      : undefined;

  return (
    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
      {selectionMode ? (
        <Checkbox
          size="small"
          checked={selected}
          onChange={() => onToggleSelected(message.id)}
          slotProps={{ input: { 'aria-label': t('chat.selectMessage') } }}
          sx={{ mt: 0.5, ml: -0.5 }}
        />
      ) : null}
      <Box
        sx={{
          position: 'relative',
          flex: 1,
          minWidth: 0,
          '&:hover .msg-action-row, &:focus-within .msg-action-row': {
            opacity: 1,
          },
        }}
      >
        {showModelChip ? (
          <Box
            sx={{
              mb: 0.5,
              display: 'flex',
              justifyContent: 'center',
              ...contentWidthSx,
            }}
          >
            <Chip
              size="small"
              variant="outlined"
              color="primary"
              label={message.modelId ? getModelLabel(message.modelId) : t('chat.assistant')}
              sx={{
                color: '#dceeff',
                backgroundColor: `rgba(5, 32, 60, ${GLASS_SURFACE_OPACITY})`,
                ...glassBackdropSx,
                borderColor: 'rgba(153, 195, 232, 0.4)',
                boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08)',
                boxSizing: 'border-box',
                '& .MuiChip-label': {
                  px: 1,
                },
              }}
            />
          </Box>
        ) : null}
        <Box
          className={
            isUserMessage ? 'arch-user-message' : 'assistant-action-hover-zone'
          }
          sx={{
            ...contentWidthSx,
            ...(!isUserMessage
              ? {
                  position: 'relative',
                  '&::before': {
                    content: '""',
                    position: 'absolute',
                    inset: '-6px',
                    zIndex: 0,
                  },
                  '& > *': {
                    position: 'relative',
                    zIndex: 1,
                  },
                  '& .assistant-action-buttons': {
                    opacity: 0,
                    pointerEvents: 'none',
                    transition: 'opacity 0.15s ease',
                  },
                  '&:hover .assistant-action-buttons, &:focus-within .assistant-action-buttons': {
                    opacity: 1,
                    pointerEvents: 'auto',
                  },
                  '@media (hover: none)': {
                    '& .assistant-action-buttons': {
                      opacity: 1,
                      pointerEvents: 'auto',
                    },
                  },
                  '@media (max-width:599.95px)': {
                    '& .assistant-action-buttons': {
                      opacity: 1,
                      pointerEvents: 'auto',
                    },
                  },
                }
              : {}),
            ...(isUserMessage
              ? {
                  '& .MuiPaper-root': {
                    background: [
                      `linear-gradient(108deg, rgba(91, 209, 229, ${GLASS_SURFACE_OPACITY}) 0%, `,
                      `rgba(130, 182, 237, ${GLASS_SURFACE_OPACITY}) 52%, rgba(152, 167, 237, ${GLASS_SURFACE_OPACITY}) 100%)`,
                    ].join(''),
                    backgroundImage: [
                      `linear-gradient(108deg, rgba(91, 209, 229, ${GLASS_SURFACE_OPACITY}) 0%, `,
                      `rgba(130, 182, 237, ${GLASS_SURFACE_OPACITY}) 52%, rgba(132, 147, 232, ${GLASS_SURFACE_OPACITY}) 100%)`,
                    ].join(''),
                    ...glassBackdropSx,
                    color: '#ffffff',
                    border: '1px solid rgba(221, 244, 255, 0.2)',
                    borderRadius: '12px',
                    boxShadow: [
                      '0 8px 20px rgba(0, 12, 31, 0.18)',
                      'inset 0 1px 0 rgba(255, 255, 255, 0.22)',
                    ].join(', '),
                  },
                }
              : {}),
          }}
        >
          {content}
          {showMetrics && metrics ? (
            <Box
              className={isPlanCard ? 'arch-plan-metrics-bar' : undefined}
              sx={
                isPlanCard
                  ? {
                      minWidth: 0,
                      '& :is(.MuiStack-root, .MuiBox-root):has(> .MuiIconButton-root:nth-of-type(4)) > .MuiIconButton-root:nth-of-type(n + 2)': {
                        marginLeft: '-2px',
                      },
                    }
                  : undefined
              }
            >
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
                onCopy={() => onCopy(message.id)}
                onOpenDiagram={
                  parsed?.kind === 'plan'
                    ? () => onOpenDiagram(parsed)
                    : undefined
                }
                onExport={() => onStartSelectionExport(message.id)}
                onDelete={() => onDelete(message.id)}
              />
            </Box>
          ) : null}
        </Box>

        {/* User-message action buttons – rendered under the body */}
        {showActionRow ? (
          <Box
            className="msg-action-row"
            sx={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 0.5,
              mt: 0.5,
              opacity: 0,
              transition: 'opacity 0.15s',
              color: 'text.secondary',
            }}
          >
            {showCopyRequestButton ? (
              <Tooltip title={t('chat.copyRequest')}>
                <IconButton
                  size="small"
                  onClick={() => onCopy(message.id)}
                  aria-label={t('chat.copyRequest')}
                  sx={{ ...compactUserActionButtonSx, color: 'inherit' }}
                >
                  <ContentCopyOutlinedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            ) : null}
            {showRetryButton ? (
              <Tooltip
                title={
                  anyStreaming
                    ? t('chat.waitForResponse')
                    : t('chat.generateResponse')
                }
              >
                <span>
                  <IconButton
                    size="small"
                    onClick={() => onRetryOrphanedUser(message.id)}
                    disabled={anyStreaming}
                    aria-label={t('chat.generateResponse')}
                    sx={{ ...compactUserActionButtonSx, color: 'inherit' }}
                  >
                    <RefreshOutlinedIcon fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
            ) : null}
            {showEditButton ? (
              <Tooltip
                title={
                  anyStreaming ? t('chat.waitForResponse') : t('chat.editMessage')
                }
              >
                <span>
                  <IconButton
                    size="small"
                    onClick={handleStartEdit}
                    disabled={anyStreaming}
                    aria-label={t('chat.editMessage')}
                    sx={{ ...compactUserActionButtonSx, color: 'inherit' }}
                  >
                    <EditOutlinedIcon fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
            ) : null}
            {showUserDeleteButton ? (
              <Tooltip title={t('chat.deleteMessage')}>
                <IconButton
                  size="small"
                  onClick={() => onDelete(message.id)}
                  aria-label={t('chat.deleteMessage')}
                  sx={{ ...compactUserActionButtonSx, color: 'inherit' }}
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
  horizontalExpandedIds: Set<string>;
  onToggleCard: ToggleCardHandler;
  onDelete: (id: string) => void;
  onCopy: (id: string) => void;
  onFeedback: (id: string, feedback: MessageFeedback | undefined) => void;
  selectionMode: boolean;
  selected: boolean;
  onToggleSelected: (id: string) => void;
  onStartSelectionExport: (id: string) => void;
  onOpenDiagram: (plan: ProjectPlan) => void;
  hasPair: boolean;
  onRegenerate: (assistantId: string) => void;
  onRetryOrphanedUser: (userId: string) => void;
  onEditMessage: (userId: string, newText: string) => void;
  anyStreaming: boolean;
  forceExpanded: boolean;
  matchCount: number;
}

export const SingleMessageRow = memo(function SingleMessageRow({
  side,
  query,
  expandedIds,
  horizontalExpandedIds,
  onToggleCard,
  onDelete,
  onCopy,
  onFeedback,
  selectionMode,
  selected,
  onToggleSelected,
  onStartSelectionExport,
  onOpenDiagram,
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
        horizontalExpandedIds={horizontalExpandedIds}
        onToggleCard={onToggleCard}
        onDelete={onDelete}
        onCopy={onCopy}
        onFeedback={onFeedback}
        selectionMode={selectionMode}
        selected={selected}
        onToggleSelected={onToggleSelected}
        onStartSelectionExport={onStartSelectionExport}
        onOpenDiagram={onOpenDiagram}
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
  horizontalExpandedIds: Set<string>;
  onToggleCard: ToggleCardHandler;
  onDelete: (id: string) => void;
  onCopy: (id: string) => void;
  onFeedback: (id: string, feedback: MessageFeedback | undefined) => void;
  selectionMode: boolean;
  leftSelected: boolean;
  rightSelected: boolean;
  onToggleSelected: (id: string) => void;
  onStartSelectionExport: (id: string) => void;
  onOpenDiagram: (plan: ProjectPlan) => void;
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

export const ComparePairRow = memo(function ComparePairRow({
  left,
  right,
  query,
  expandedIds,
  horizontalExpandedIds,
  onToggleCard,
  onDelete,
  onCopy,
  onFeedback,
  selectionMode,
  leftSelected,
  rightSelected,
  onToggleSelected,
  onStartSelectionExport,
  onOpenDiagram,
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
  const { t } = useLanguage();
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

  const handleDiffToggle = (): void => {
    if (!pairId) {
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
        <Tooltip title={t('chat.diffMode')} arrow>
          <span>
            <IconButton
              size="small"
              color={diffModeEnabled ? 'primary' : 'default'}
              onClick={handleDiffToggle}
              disabled={!pairReady || !pairId}
              aria-label={t('chat.toggleDiffMode')}
              aria-pressed={diffModeEnabled}
            >
              <DifferenceOutlinedIcon />
            </IconButton>
          </span>
        </Tooltip>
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
            horizontalExpandedIds={horizontalExpandedIds}
            onToggleCard={onToggleCard}
            onDelete={onDelete}
            onCopy={onCopy}
            onFeedback={onFeedback}
            selectionMode={selectionMode}
            selected={leftSelected}
            onToggleSelected={onToggleSelected}
            onStartSelectionExport={onStartSelectionExport}
            onOpenDiagram={onOpenDiagram}
            diffHighlights={highlights?.left}
            hasPair={leftHasPair}
            onRegenerate={onRegenerate}
            onRetryOrphanedUser={onRetryOrphanedUser}
            onEditMessage={onEditMessage}
            anyStreaming={anyStreaming}
            forceExpanded={leftForceExpanded}
            matchCount={leftMatchCount}
            planAlignment="end"
          />
        }
        right={
          <MessageSideContent
            side={right}
            query={query}
            expandedIds={expandedIds}
            horizontalExpandedIds={horizontalExpandedIds}
            onToggleCard={onToggleCard}
            onDelete={onDelete}
            onCopy={onCopy}
            onFeedback={onFeedback}
            selectionMode={selectionMode}
            selected={rightSelected}
            onToggleSelected={onToggleSelected}
            onStartSelectionExport={onStartSelectionExport}
            onOpenDiagram={onOpenDiagram}
            diffHighlights={highlights?.right}
            hasPair={rightHasPair}
            onRegenerate={onRegenerate}
            onRetryOrphanedUser={onRetryOrphanedUser}
            onEditMessage={onEditMessage}
            anyStreaming={anyStreaming}
            forceExpanded={rightForceExpanded}
            matchCount={rightMatchCount}
            planAlignment="start"
          />
        }
      />
    </Box>
  );
});
