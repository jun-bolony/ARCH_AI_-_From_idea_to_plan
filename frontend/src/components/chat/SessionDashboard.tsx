// frontend/src/components/chat/SessionDashboard.tsx
//
// Stage 9: a compact session-level metrics bar. Shows the average
// response latency and the total token consumption.
//
// The component is purely presentational: ChatPage computes the stats
// with useMemo over the current messages array and passes them in.
//
// Post-Stage 13 removal: the Saved / Dismissed / Rated counters have
// been removed along with the Save / Dismiss rating buttons on
// MessageMetricsBar. The feedback loop is no longer part of the UI, so
// SessionStats now carries only the latency and token aggregates.

import { Box, Typography } from '@mui/material';
import { formatLatency } from '../../pages/chatPageHelpers';

export interface SessionStats {
  avgLatencyMs: number;
  totalTokens: number;
}

interface SessionDashboardProps {
  stats: SessionStats;
}

export default function SessionDashboard({ stats }: SessionDashboardProps) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 2,
        flexWrap: 'wrap',
        px: 1.5,
        py: 0.75,
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
      }}
    >
      <Typography
        variant="caption"
        sx={{ fontWeight: 600, color: 'text.secondary' }}
      >
        Session metrics
      </Typography>

      <Typography variant="caption">
        Avg latency: <strong>{formatLatency(stats.avgLatencyMs)}</strong>
      </Typography>

      <Typography variant="caption">
        Total tokens: <strong>{stats.totalTokens.toLocaleString()}</strong>
      </Typography>
    </Box>
  );
}