// frontend/src/components/chat/SearchMatchBar.tsx
//
// Visual match bar that sits immediately to the LEFT of the ChatNavRail.
// It mirrors the rail row-for-row and displays the number of matches in
// the corresponding conversation turn, plus a small colored indicator
// whose size reflects whether the turn has matches at all.
//
// The bar is purely visual: it owns no state, does not respond to
// clicks and does not participate in the search navigation. The
// navigation itself is driven by the prev/next buttons in SearchInput.
//
// Alignment contract:
//   - Same row height (12 px) and same row gap (4 px) as ChatNavRail.
//   - Same parent flex container owns the vertical scrollbar, so the
//     two bars always scroll together and stay row-aligned.
//   - The bar is only rendered when ChatNavRail is rendered AND a
//     search query yields at least one match. This is decided by the
//     parent (ChatPage).

import { memo } from 'react';
import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';
import type { NavAnchor } from '../../utils/chatNavigation';

interface SearchMatchBarProps {
  anchors: NavAnchor[];
  // Match count per anchor id (i.e. per conversation turn that the rail
  // renders). Anchors without a count are treated as zero.
  matchCountByAnchor: Map<string, number>;
}

const SearchMatchBar = memo(function SearchMatchBar({
  anchors,
  matchCountByAnchor,
}: SearchMatchBarProps): ReactNode {
  if (anchors.length === 0) {
    return null;
  }

  return (
    <Box
      component="aside"
      aria-label="Search matches"
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        gap: '4px',
      }}
    >
      {anchors.map((anchor) => {
        const count = matchCountByAnchor.get(anchor.id) ?? 0;
        const isActive = count > 0;
        return (
          <Box
            key={anchor.id}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 0.5,
              height: 12,
            }}
          >
            <Typography
              variant="caption"
              sx={{
                fontSize: 10,
                lineHeight: 1,
                minWidth: 14,
                textAlign: 'right',
                color: isActive ? 'text.primary' : 'text.disabled',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {count}
            </Typography>
            <Box
              sx={{
                width: 4,
                height: isActive ? 8 : 3,
                borderRadius: 1,
                bgcolor: isActive ? 'warning.main' : 'divider',
              }}
            />
          </Box>
        );
      })}
    </Box>
  );
});

export default SearchMatchBar;