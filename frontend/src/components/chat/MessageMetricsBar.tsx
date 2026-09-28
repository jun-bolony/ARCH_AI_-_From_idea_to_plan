// frontend/src/components/chat/MessageMetricsBar.tsx
//
// Stage 9: a compact metrics strip rendered below each finished
// assistant response. Shows the measured latency, the total token
// count (with a tooltip containing the prompt / completion breakdown),
// and two rating controls (Save / Dismiss).
//
// The component is purely presentational: it owns no application state.
// The current rating and the update handler are passed in from
// ChatPage through MessageSideContent.

import { Box, IconButton, Tooltip, Typography } from '@mui/material';
import CheckOutlinedIcon from '@mui/icons-material/CheckOutlined';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import type { MessageFeedback, MessageMetrics } from '../../types/chat';
import { formatLatency } from '../../pages/chatPageHelpers';

interface MessageMetricsBarProps {
  metrics: MessageMetrics;
  feedback?: MessageFeedback;
  // Called with 'saved' / 'dismissed' when the user selects a rating,
  // or with undefined when the currently active rating is cleared by
  // clicking its button a second time.
  onFeedback: (feedback: MessageFeedback | undefined) => void;
}

export default function MessageMetricsBar({
  metrics,
  feedback,
  onFeedback,
}: MessageMetricsBarProps) {
  const handleSave = (): void => {
    onFeedback(feedback === 'saved' ? undefined : 'saved');
  };

  const handleDismiss = (): void => {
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

      <Box sx={{ ml: 'auto', display: 'flex', gap: 0.25 }}>
        <Tooltip title={feedback === 'saved' ? 'Saved' : 'Save'}>
          <IconButton
            size="small"
            color={feedback === 'saved' ? 'success' : 'inherit'}
            onClick={handleSave}
            aria-label="Save this response"
          >
            <CheckOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title={feedback === 'dismissed' ? 'Dismissed' : 'Dismiss'}>
          <IconButton
            size="small"
            color={feedback === 'dismissed' ? 'error' : 'inherit'}
            onClick={handleDismiss}
            aria-label="Dismiss this response"
          >
            <CloseOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
    </Box>
  );
}