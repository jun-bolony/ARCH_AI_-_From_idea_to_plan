// frontend/src/components/chat/SessionDashboard.tsx
//
// Stage 9: a compact session-level metrics bar. Shows the average
// response latency, the total token consumption, and the thumbs
// up / thumbs down tally for the current session.
//
// The component is purely presentational: ChatPage computes the stats
// with useMemo over the current messages array and passes them in.
//
// Personalization indicator: when the preference profile has crossed
// its minimum-signal thresholds, a small "Personalized from N liked /
// M disliked" caption is rendered. This makes the adaptive behavior
// visible to the user - otherwise the preference block is completely
// invisible in the UI, because it is intentionally not stored in the
// editable prompt settings.

import { Box, Tooltip, Typography } from '@mui/material';
import { formatLatency } from '../../pages/chatPageHelpers';

export interface SessionStats {
  avgLatencyMs: number;
  totalTokens: number;
  likedCount: number;
  dislikedCount: number;
  ratedCount: number;
}

interface SessionDashboardProps {
  stats: SessionStats;
  // True when the preference profile has enough signal to affect
  // subsequent requests. Drives the personalization indicator.
  personalized: boolean;
}

export default function SessionDashboard({
  stats,
  personalized,
}: SessionDashboardProps) {
  const likedPercent =
    stats.ratedCount > 0
      ? Math.round((stats.likedCount / stats.ratedCount) * 100)
      : 0;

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

      {stats.ratedCount > 0 ? (
        <Typography variant="caption">
          Liked: <strong>{stats.likedCount}</strong> ({likedPercent}%)
        </Typography>
      ) : null}

      {personalized ? (
        <Tooltip title="Future responses adapt to your likes and dislikes in this session">
          <Typography
            variant="caption"
            sx={{ color: 'success.main', fontWeight: 600 }}
          >
            Personalized from {stats.likedCount} liked / {stats.dislikedCount}{' '}
            disliked
          </Typography>
        </Tooltip>
      ) : null}
    </Box>
  );
}