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
import { useLanguage } from '../../context/LanguageContext';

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
  const { t } = useLanguage();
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
      }}
    >
      <Typography
        variant="caption"
        sx={{ fontWeight: 600, color: 'text.secondary' }}
      >
        {t('metrics.sessionTitle')}
      </Typography>

      <Typography variant="caption">
        {t('metrics.avgLatency')} <strong>{formatLatency(stats.avgLatencyMs)}</strong>
      </Typography>

      <Typography variant="caption">
        {t('metrics.totalTokens')} <strong>{stats.totalTokens.toLocaleString()}</strong>
      </Typography>

      {stats.ratedCount > 0 ? (
        <Typography variant="caption">
          {t('metrics.liked')} <strong>{stats.likedCount}</strong> ({likedPercent}%)
        </Typography>
      ) : null}

      {personalized ? (
        <Tooltip title={t('metrics.futureResponsesAdapt')}>
          <Typography
            variant="caption"
            sx={{ color: 'success.main', fontWeight: 600 }}
          >
            {t('metrics.personalizedFrom', { liked: stats.likedCount, disliked: stats.dislikedCount })}
          </Typography>
        </Tooltip>
      ) : null}
    </Box>
  );
}
