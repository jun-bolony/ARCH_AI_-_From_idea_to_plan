// frontend/src/components/chat/MessageMetricsBar.tsx
//
// Stage 9: a compact metrics strip rendered below each finished
// assistant response. Shows the measured latency, the total token
// count (with a tooltip containing the prompt / completion breakdown),
// and a pair of thumbs up / thumbs down buttons.
//
// Regenerate (post-Stage 15): an optional refresh button is rendered
// next to the rating buttons. It is controlled by two optional props:
//   - onRegenerate: invoked when the user clicks the button. When this
//     prop is undefined, the button is not rendered at all (safe
//     fallback for any caller that does not want regeneration).
//   - canRegenerate: when explicitly false, the button is rendered but
//     disabled, with a tooltip explaining why. This is used for
//     orphaned assistant responses whose paired user request no longer
//     exists in the session.
//
// The component is purely presentational: it owns no application
// state. The rating value lives in UIMessage.feedback and is
// controlled by the parent through the onFeedback callback. The
// regenerate button is a fire-and-forget trigger; all state changes
// happen in ChatPage.
//
// The internal MessageFeedback values are unchanged from the earlier
// Save / Dismiss buttons: 'saved' is the thumbs-up state and
// 'dismissed' is the thumbs-down state. Clicking an already-active
// button clears the rating (onFeedback(undefined)), matching the
// toggle behavior of the original implementation.
//
// Layout update (markers 1 & 2):
//   - Thumbs up / down are grouped on the left.
//   - Metrics (latency + tokens) are centered.
//   - Action buttons (copy, diagram, regenerate, export, delete) are grouped
//     on the right. The rating and utility button groups can be revealed
//     independently of the always-visible center metrics.
//   - All action buttons share the same size and color as the
//     regenerate button.
//
// v0.17.0:
//   - Action buttons color changed to 'inherit' to match inactive
//     thumbs up/down buttons.
//   - Gap between action buttons reduced from 0.5 to 0.33.
// v0.18.17:
//   - Action buttons are reduced to 20px targets with 14px icons.
//   - A plan-only architecture diagram action is available between Copy
//     and Regenerate.

import { Box, IconButton, Tooltip, Typography } from '@mui/material';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import ThumbDownOutlinedIcon from '@mui/icons-material/ThumbDownOutlined';
import ThumbUpOutlinedIcon from '@mui/icons-material/ThumbUpOutlined';
import type { MessageFeedback, MessageMetrics } from '../../types/chat';
import { formatLatency } from '../../pages/chatPageHelpers';

const compactIconButtonSx = {
  p: '3px',
  '& .MuiSvgIcon-root': {
    fontSize: '20px',
  },
};

interface MessageMetricsBarProps {
  metrics: MessageMetrics;
  feedback?: MessageFeedback;
  onFeedback: (feedback: MessageFeedback | undefined) => void;
  // Regenerate trigger. When undefined, the button is not rendered.
  onRegenerate?: () => void;
  // When explicitly false, the regenerate button is rendered but
  // disabled (e.g. orphaned assistant with no paired user request).
  // When true or undefined, the button is enabled.
  canRegenerate?: boolean;
  // Action triggers for copy, export and delete.
  onCopy?: () => void;
  // Opens the architecture diagram for this specific plan.
  onOpenDiagram?: () => void;
  onExport?: () => void;
  onDelete?: () => void;
}

export default function MessageMetricsBar({
  metrics,
  feedback,
  onFeedback,
  onRegenerate,
  canRegenerate,
  onCopy,
  onOpenDiagram,
  onExport,
  onDelete,
}: MessageMetricsBarProps) {
  // Clicking an active button clears the rating. Otherwise it sets the
  // corresponding state.
  const handleLike = (): void => {
    onFeedback(feedback === 'saved' ? undefined : 'saved');
  };

  const handleDislike = (): void => {
    onFeedback(feedback === 'dismissed' ? undefined : 'dismissed');
  };

  const regenerateDisabled = canRegenerate === false;

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        mt: 0.5,
        px: 1,
        width: '100%',
        color: 'text.secondary',
        flexWrap: 'wrap',
      }}
    >
      {/* Left side: Rating buttons */}
      <Box
        className="assistant-action-buttons"
        sx={{
          display: 'flex',
          alignItems: 'center',
          flex: 1,
          gap: 0.5,
          minWidth: 'max-content',
        }}
      >
        <Tooltip title="Helpful">
          <IconButton
            size="small"
            onClick={handleLike}
            aria-label="Mark response as helpful"
            sx={{
              ...compactIconButtonSx,
              color: feedback === 'saved' ? 'success.main' : 'inherit',
            }}
          >
            <ThumbUpOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>

        <Tooltip title="Not helpful">
          <IconButton
            size="small"
            onClick={handleDislike}
            aria-label="Mark response as not helpful"
            sx={{
              ...compactIconButtonSx,
              color: feedback === 'dismissed' ? 'error.main' : 'inherit',
            }}
          >
            <ThumbDownOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>

      {/* Center: Metrics */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          justifyContent: 'center',
          flex: '0 0 auto',
        }}
      >
        <Typography variant="caption">
          {formatLatency(metrics.latencyMs)}
        </Typography>

        <Typography variant="caption" sx={{ opacity: 0.5 }}>
          ·
        </Typography>

        <Tooltip
          title={`Prompt: ${metrics.promptTokens} · Completion: ${metrics.completionTokens}`}
        >
          <Typography variant="caption">
            {metrics.totalTokens.toLocaleString()} tokens
          </Typography>
        </Tooltip>
      </Box>

      {/* Right side: Action buttons */}
      <Box
        className="assistant-action-buttons"
        sx={{
          display: 'flex',
          alignItems: 'center',
          flex: 1,
          justifyContent: 'flex-end',
          gap: 0.16,
          minWidth: 'max-content',
        }}
      >
        {onCopy ? (
          <Tooltip title="Copy as Markdown">
            <IconButton
              size="small"
              onClick={onCopy}
              aria-label="Copy as Markdown"
              sx={{ ...compactIconButtonSx, color: 'inherit' }}
            >
              <ContentCopyOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        ) : null}

        {onOpenDiagram ? (
          <Tooltip title="View architecture diagram">
            <IconButton
              size="small"
              onClick={onOpenDiagram}
              aria-label="View architecture diagram"
              sx={{ ...compactIconButtonSx, color: 'inherit' }}
            >
              <AccountTreeOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        ) : null}

        {onRegenerate ? (
          <Tooltip
            title={
              regenerateDisabled
                ? 'No matching request'
                : 'Regenerate response'
            }
          >
            <span>
              <IconButton
                size="small"
                onClick={onRegenerate}
                disabled={regenerateDisabled}
                aria-label={
                  regenerateDisabled
                    ? 'Regenerate disabled: no matching request'
                    : 'Regenerate response'
                }
                sx={{ ...compactIconButtonSx, color: 'inherit' }}
              >
                <RefreshOutlinedIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        ) : null}

        {onExport ? (
          <Tooltip title="Export this message">
            <IconButton
              size="small"
              onClick={onExport}
              aria-label="Export this message"
              sx={{ ...compactIconButtonSx, color: 'inherit' }}
            >
              <DownloadOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        ) : null}

        {onDelete ? (
          <Tooltip title="Delete message">
            <IconButton
              size="small"
              onClick={onDelete}
              aria-label="Delete message"
              sx={{ ...compactIconButtonSx, color: 'inherit' }}
            >
              <DeleteOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        ) : null}
      </Box>
    </Box>
  );
}