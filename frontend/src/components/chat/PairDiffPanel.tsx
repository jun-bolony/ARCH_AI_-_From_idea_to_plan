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

function formatThroughput(value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) {
    return '-';
  }
  return `${value.toLocaleString()} tok/s`;
}

// Builds a compact delta string. When `lowerIsBetter` is true the
// smaller value is reported as the winner ("A faster by N"); otherwise
// the larger value is reported with an explicit "+N" suffix.
function buildDelta(
  left: number | undefined,
  right: number | undefined,
  lowerIsBetter: boolean,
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
    return `${winner} faster by ${diff.toLocaleString()}`;
  }
  const winner = left > right ? 'A' : 'B';
  return `${winner} +${diff.toLocaleString()}`;
}

export default function PairDiffPanel({
  left,
  right,
}: PairDiffPanelProps): ReactNode {
  const leftStats = computeSideStats(left.message);
  const rightStats = computeSideStats(right.message);

  const leftLabel = getModelLabel(left.message.modelId);
  const rightLabel = getModelLabel(right.message.modelId);

  const rows: StatRow[] = [
    {
      label: 'Characters',
      leftValue: formatCount(leftStats.charCount),
      rightValue: formatCount(rightStats.charCount),
      delta: buildDelta(leftStats.charCount, rightStats.charCount, false),
    },
    {
      label: 'Output tokens',
      leftValue: formatCount(leftStats.outputTokens),
      rightValue: formatCount(rightStats.outputTokens),
      delta: buildDelta(leftStats.outputTokens, rightStats.outputTokens, false),
      hint: 'Completion tokens only. Total tokens (prompt + completion) are shown in the metrics bar under each response.',
    },
    {
      label: 'Latency',
      leftValue:
        leftStats.latencyMs !== undefined
          ? formatLatency(leftStats.latencyMs)
          : '-',
      rightValue:
        rightStats.latencyMs !== undefined
          ? formatLatency(rightStats.latencyMs)
          : '-',
      delta: buildDelta(leftStats.latencyMs, rightStats.latencyMs, true),
    },
    {
      label: 'Throughput',
      leftValue: formatThroughput(leftStats.tokensPerSecond),
      rightValue: formatThroughput(rightStats.tokensPerSecond),
      delta: buildDelta(
        leftStats.tokensPerSecond,
        rightStats.tokensPerSecond,
        false,
      ),
      hint: 'Output tokens divided by the client-measured latency.',
    },
  ];

  return (
    <Paper variant="outlined" sx={{ p: 1.5, mb: 1 }}>
      <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>
        Diff statistics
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
        <Box sx={{ fontWeight: 600, color: 'text.secondary' }}>Metric</Box>
        <Box sx={{ fontWeight: 600 }}>{`A: ${leftLabel}`}</Box>
        <Box sx={{ fontWeight: 600 }}>{`B: ${rightLabel}`}</Box>
        <Box sx={{ fontWeight: 600, color: 'text.secondary' }}>Delta</Box>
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