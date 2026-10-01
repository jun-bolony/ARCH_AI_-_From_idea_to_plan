// frontend/src/components/chat/MessageMetricsBar.tsx
//
// Stage 9: a compact metrics strip rendered below each finished
// assistant response. Shows the measured latency and the total token
// count (with a tooltip containing the prompt / completion breakdown).
//
// The component is purely presentational: it owns no application state.
//
// Post-Stage 13 removal: the Save / Dismiss rating buttons have been
// removed from the product, along with the entire feedback prop chain.
// The MessageFeedback type and the optional UIMessage.feedback field
// remain in the type system only for backward compatibility with
// persisted sessionStorage entries; they are no longer produced or
// consumed anywhere in the UI.

import { Box, Tooltip, Typography } from '@mui/material';
import type { MessageMetrics } from '../../types/chat';
import { formatLatency } from '../../pages/chatPageHelpers';

interface MessageMetricsBarProps {
  metrics: MessageMetrics;
}

export default function MessageMetricsBar({
  metrics,
}: MessageMetricsBarProps) {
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
    </Box>
  );
}