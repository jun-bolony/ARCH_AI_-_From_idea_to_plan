// Side-by-side layout used by the compare mode.
//
// On md+ screens the two children are rendered as two equal-width grid
// columns (1fr 1fr). On xs screens the grid collapses to a single
// column so both responses stay readable on narrow viewports.
//
// The component intentionally does NOT impose any max-height or
// overflow on its children: the single vertical scrollbar of the
// session lives on the feed (Paper) in ChatPage, and each response is
// allowed to grow to its natural height.
//
// Stage 13 (Final polish and adaptivity):
//   - Wrapped in React.memo. The md+ / xs breakpoint behavior is
//     unchanged; memoization simply skips re-renders when neither the
//     left nor the right subtree reference has changed.

import { memo } from 'react';
import { Box } from '@mui/material';
import type { ReactNode } from 'react';

interface SplitViewProps {
  left: ReactNode;
  right: ReactNode;
}

const SplitView = memo(function SplitView({ left, right }: SplitViewProps) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
        gap: 2,
        alignItems: 'start',
      }}
    >
      <Box sx={{ minWidth: 0 }}>{left}</Box>
      <Box sx={{ minWidth: 0 }}>{right}</Box>
    </Box>
  );
});

export default SplitView;