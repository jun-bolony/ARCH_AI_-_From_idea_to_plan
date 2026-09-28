// frontend/src/components/chat/SessionDashboard.tsx
//
// Stage 9: a compact session-level metrics bar. Shows the average
// response latency, the total token consumption, and the number of
// saved responses (with the saved / rated percentage).
//
// The component is purely presentational: ChatPage computes the stats
// with useMemo over the current messages array and passes them in.

import { Box, Typography } from '@mui/material';
import { formatLatency } from '../../pages/chatPageHelpers';

export interface SessionStats {
  avgLatencyMs: number;
  totalTokens: number;
  savedCount: number;
  dismissedCount: number;
  ratedCount: number;
}

interface SessionDashboardProps {
  stats: SessionStats;
}

export default function SessionDashboard({ stats }: SessionDashboardProps) {
  const savedPct =
    stats.ratedCount > 0
      ? Math.round((stats.savedCount / stats.ratedCount) * 100)
      : null;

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

      <Typography variant="caption">
        Saved: <strong>{stats.savedCount}</strong>
        {savedPct !== null ? (
          <Box
            component="span"
            sx={{ ml: 0.5, color: 'text.secondary' }}
          >
            ({savedPct}%)
          </Box>
        ) : null}
      </Typography>
    </Box>
  );
}