// frontend/src/components/chat/SearchMatchBar.tsx
//
// Visual match bar that sits immediately to the LEFT of the ChatNavRail.
// It mirrors the rail row-for-row and displays the number of matches in
// the corresponding conversation turn, plus a small colored indicator
// whose size reflects whether the turn has matches at all.
//
// The marker area is purely visual: it owns no state and does not
// respond to clicks. Search navigation itself is driven by the
// prev/next buttons in SearchInput.
//
// The arrow rows (v0.17.6) mirror the ChatNavRail's up/down arrows and
// carry an aggregate badge for the hidden anchors on the corresponding
// side. They are also visually-only (the clickable arrows live on the
// rail, immediately to the right).
//
// Alignment contract:
//   - Same row height (12 px for markers, ARROW_BOX_SIZE for arrow
//     rows) and same row gap (8 px) as ChatNavRail.
//   - Same parent flex container owns the vertical scrollbar, so the
//     two bars always scroll together and stay row-aligned.
//   - The bar is only rendered when ChatNavRail is rendered AND a
//     search query yields at least one match. This is decided by the
//     parent (ChatPage).

import { memo } from 'react';
import type { ReactNode } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { Box, Typography } from '@mui/material';
import type { NavAnchor } from '../../utils/chatNavigation';

// Height of the arrow row. Must match ARROW_BOX_SIZE in ChatNavRail so
// the two bars stay row-aligned.
const ARROW_BOX_SIZE = 22;

interface SearchMatchBarProps {
  // The anchors to render, in feed order. When windowing is active
  // this is already the sliced window, NOT the full anchor list.
  anchors: NavAnchor[];
  // Match count per anchor id (i.e. per conversation turn that the rail
  // renders). Anchors without a count are treated as zero.
  matchCountByAnchor: Map<string, number>;
  // Windowing (v0.17.6): true when ChatNavRail is rendering arrows.
  // When false, no arrow rows are rendered and the bar looks exactly
  // as it did before.
  showArrows?: boolean;
  // Whether there are hidden anchors above the current window. Drives
  // the visibility of the aggregate up-arrow badge.
  hasHiddenAbove?: boolean;
  // Whether there are hidden anchors below the current window. Drives
  // the visibility of the aggregate down-arrow badge.
  hasHiddenBelow?: boolean;
  // Total number of matches across the hidden anchors above the
  // current window. Rendered as a badge on the up-arrow row.
  hiddenAboveMatchCount?: number;
  // Total number of matches across the hidden anchors below the
  // current window. Rendered as a badge on the down-arrow row.
  hiddenBelowMatchCount?: number;
}

const SearchMatchBar = memo(function SearchMatchBar({
  anchors,
  matchCountByAnchor,
  showArrows = false,
  hasHiddenAbove = false,
  hasHiddenBelow = false,
  hiddenAboveMatchCount = 0,
  hiddenBelowMatchCount = 0,
}: SearchMatchBarProps): ReactNode {
  const { t } = useLanguage();
  if (anchors.length === 0) {
    return null;
  }

  // Aggregate badge for one hidden side. Shown only when the arrow row
  // is present, the side actually has hidden anchors, and at least one
  // match exists on that side. Renders in the same style as per-marker
  // badges so it reads as a "sum" of the hidden marks.
  const renderArrowRow = (active: boolean, count: number): ReactNode => {
    const showBadge = active && count > 0;
    return (
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          height: ARROW_BOX_SIZE,
          width: 22,
          gap: 0.5,
        }}
      >
        {showBadge && (
          <>
            <Typography
              variant="caption"
              sx={{
                fontSize: 10,
                lineHeight: 1,
                minWidth: 14,
                textAlign: 'right',
                color: 'text.primary',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {count}
            </Typography>
            <Box
              sx={{
                width: 4,
                height: 8,
                borderRadius: 1,
                bgcolor: 'warning.main',
              }}
            />
          </>
        )}
      </Box>
    );
  };

  return (
    <Box
      component="aside"
      aria-label={t('search.matches')}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        gap: '8px',
      }}
    >
      {showArrows && renderArrowRow(hasHiddenAbove, hiddenAboveMatchCount)}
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
      {showArrows && renderArrowRow(hasHiddenBelow, hiddenBelowMatchCount)}
    </Box>
  );
});

export default SearchMatchBar;