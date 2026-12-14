// frontend/src/components/chat/PairDiffPanel.tsx
//
// Statistics panel shown above a compare pair when diff mode is enabled
// for that pair. Renders a compact table with one row per metric:
// characters, output tokens, latency and throughput. The Delta column
// marks which side produced a larger value (or which side was faster
// for latency / throughput comparisons).
//
// The component is purely presentational: it receives the two sides of
// the pair, derives the statistics via computeSideStats and renders the
// result. No state is owned here, no storage is touched, and no backend
// call is involved.

import { Box, Paper, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { computeSideStats } from '../../utils/diffHighlights';
import { formatLatency, getModelLabel } from '../../pages/chatPageHelpers';
import type { RenderedMessage } from '../../pages/chatPageHelpers';
import { useLanguage } from '../../context/LanguageContext';

interface PairDiffPanelProps {
  left: RenderedMessage;
  right: RenderedMessage;
}

interface StatRow {
  label: string;
  leftValue: string;
  rightValue: string;
  delta: string;
  hint?: string;
}

function formatCount(value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) {
    return '-';
  }
  return value.toLocaleString();
}

function formatThroughput(
  value: number | undefined,
  t: (key: string) => string,
): string {
  if (value === undefined || !Number.isFinite(value)) {
    return '-';
  }
  return `${value.toLocaleString()} ${t('metrics.tokensPerSecond')}`;
}

// Builds a compact delta string. When `lowerIsBetter` is true the
// smaller value is reported as the winner ("A faster by N"); otherwise
// the larger value is reported with an explicit "+N" suffix.
function buildDelta(
  left: number | undefined,
  right: number | undefined,
  lowerIsBetter: boolean,
  t: (key: string, params?: Record<string, string | number>) => string,
): string {
  if (left === undefined || right === undefined) {
    return '-';
  }
  if (left === right) {
    return '=';
  }
  const diff = Math.abs(left - right);
  if (lowerIsBetter) {
    const winner = left < right ? 'A' : 'B';
    return t('metrics.fasterBy', { side: winner, count: diff.toLocaleString() });
  }
  const winner = left > right ? 'A' : 'B';
  return t('metrics.positiveDelta', { side: winner, count: diff.toLocaleString() });
}

export default function PairDiffPanel({
  left,
  right,
}: PairDiffPanelProps): ReactNode {
  const { t } = useLanguage();
  const leftStats = computeSideStats(left.message);
  const rightStats = computeSideStats(right.message);

  const leftLabel = left.message.modelId ? getModelLabel(left.message.modelId) : t('chat.assistant');
  const rightLabel = right.message.modelId ? getModelLabel(right.message.modelId) : t('chat.assistant');

  const rows: StatRow[] = [
    {
      label: t('metrics.characters'),
      leftValue: formatCount(leftStats.charCount),
      rightValue: formatCount(rightStats.charCount),
      delta: buildDelta(leftStats.charCount, rightStats.charCount, false, t),
    },
    {
      label: t('metrics.outputTokens'),
      leftValue: formatCount(leftStats.outputTokens),
      rightValue: formatCount(rightStats.outputTokens),
      delta: buildDelta(leftStats.outputTokens, rightStats.outputTokens, false, t),
      hint: t('metrics.outputTokensHint'),
    },
    {
      label: t('metrics.latency'),
      leftValue:
        leftStats.latencyMs !== undefined
          ? formatLatency(leftStats.latencyMs)
          : '-',
      rightValue:
        rightStats.latencyMs !== undefined
          ? formatLatency(rightStats.latencyMs)
          : '-',
      delta: buildDelta(leftStats.latencyMs, rightStats.latencyMs, true, t),
    },
    {
      label: t('metrics.throughput'),
      leftValue: formatThroughput(leftStats.tokensPerSecond, t),
      rightValue: formatThroughput(rightStats.tokensPerSecond, t),
      delta: buildDelta(
        leftStats.tokensPerSecond,
        rightStats.tokensPerSecond,
        false,
        t,
      ),
      hint: t('metrics.throughputHint'),
    },
  ];

  return (
    <Paper variant="outlined" sx={{ p: 1.5, mb: 1 }}>
      <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>
        {t('metrics.diffStatistics')}
      </Typography>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: '120px 1fr 1fr 1.2fr' },
          rowGap: 0.5,
          columnGap: 1.5,
          fontSize: 13,
          alignItems: 'center',
        }}
      >
        <Box sx={{ fontWeight: 600, color: 'text.secondary' }}>{t('metrics.metric')}</Box>
        <Box sx={{ fontWeight: 600 }}>{`A: ${leftLabel}`}</Box>
        <Box sx={{ fontWeight: 600 }}>{`B: ${rightLabel}`}</Box>
        <Box sx={{ fontWeight: 600, color: 'text.secondary' }}>{t('metrics.delta')}</Box>
        {rows.map((row) => (
          <MetricRow key={row.label} row={row} />
        ))}
      </Box>
    </Paper>
  );
}

// Renders one metric row as four grid cells. Because this component is
// used inside a CSS grid, returning a fragment keeps the four children
// as direct grid items without an extra wrapper element.
function MetricRow({ row }: { row: StatRow }): ReactNode {
  return (
    <>
      <Box sx={{ color: 'text.secondary' }}>{row.label}</Box>
      <Box>{row.leftValue}</Box>
      <Box>{row.rightValue}</Box>
      <Box sx={{ color: 'text.secondary' }} title={row.hint ?? undefined}>
        {row.delta}
      </Box>
    </>
  );
}