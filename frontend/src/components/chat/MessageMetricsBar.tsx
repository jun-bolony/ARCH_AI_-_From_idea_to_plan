// frontend/src/components/chat/MessageMetricsBar.tsx
//
// Stage 9: a compact metrics strip rendered below each finished
// assistant response. Shows the measured latency, the total token
// count (with a tooltip containing the prompt / completion breakdown),
// and a pair of thumbs up / thumbs down buttons.
//
// The component is purely presentational: it owns no application
// state. The rating value lives in UIMessage.feedback and is
// controlled by the parent through the onFeedback callback.
//
// The internal MessageFeedback values are unchanged from the earlier
// Save / Dismiss buttons: 'saved' is the thumbs-up state and
// 'dismissed' is the thumbs-down state. Clicking an already-active
// button clears the rating (onFeedback(undefined)), matching the
// toggle behavior of the original implementation.

import { Box, IconButton, Tooltip, Typography } from '@mui/material';
import ThumbDownOutlinedIcon from '@mui/icons-material/ThumbDownOutlined';
import ThumbUpOutlinedIcon from '@mui/icons-material/ThumbUpOutlined';
import type { MessageFeedback, MessageMetrics } from '../../types/chat';
import { formatLatency } from '../../pages/chatPageHelpers';

interface MessageMetricsBarProps {
  metrics: MessageMetrics;
  feedback?: MessageFeedback;
  onFeedback: (feedback: MessageFeedback | undefined) => void;
}

export default function MessageMetricsBar({
  metrics,
  feedback,
  onFeedback,
}: MessageMetricsBarProps) {
  // Clicking an active button clears the rating. Otherwise it sets the
  // corresponding state.
  const handleLike = (): void => {
    onFeedback(feedback === 'saved' ? undefined : 'saved');
  };

  const handleDislike = (): void => {
    onFeedback(feedback === 'dismissed' ? undefined : 'dismissed');
  };

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        mt: 0.5,
        px: 1,
        color: 'text.secondary',
        flexWrap: 'wrap',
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

      <Box sx={{ display: 'flex', alignItems: 'center', ml: 0.5 }}>
        <Tooltip title="Helpful">
          <IconButton
            size="small"
            onClick={handleLike}
            aria-label="Mark response as helpful"
            sx={{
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
              color: feedback === 'dismissed' ? 'error.main' : 'inherit',
            }}
          >
            <ThumbDownOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
    </Box>
  );
}