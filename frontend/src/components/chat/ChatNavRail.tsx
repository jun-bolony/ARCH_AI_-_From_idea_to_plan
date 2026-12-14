// frontend/src/components/chat/ChatNavRail.tsx
//
// Fixed right-hand navigation rail for the chat feed, inspired by the
// DeepSeek chat sidebar. Renders one marker per conversation turn:
//   - a thin horizontal pill for a request;
//   - a distinct warning marker for an orphaned answer.
//
// Hovering a marker shows a tooltip with the request preview (or the
// orphaned-answer label); clicking scrolls the feed to the
// corresponding row.
//
// The component is purely presentational: it owns no state and derives
// everything from props. It is memoized so feed re-renders caused by
// unrelated state (search query, dialogs, snackbars) do not recompute
// the rail.
//
// Positioning:
//   - The FIXED positioning is owned by the parent (ChatPage) so that
//     ChatNavRail can share a single fixed flex container with the
//     SearchMatchBar. This keeps the two bars row-aligned while the
//     parent handles the responsive display breakpoint, vertical
//     centering and, when the group overflows the viewport, the shared
//     scroll container.
//   - The rail itself is a simple flex column with the row-gap and
//     align-items that used to live on the fixed wrapper.
//
// The rail is hidden by the parent while:
//   - selection mode is active (checkboxes take over the left edge);
//   - the feed is empty or contains a single turn;
//   - the viewport is below the lg breakpoint.
//
// Tooltips open to the LEFT (placement="left"), toward the feed, so a
// long request preview is not clipped by the viewport edge.
//
// Hover highlight for inactive markers:
//   - Inactive pill markers use the #4C4C4C color by default.
//     Hovering the 22x12 hit-box brightens the pill to `text.secondary`
//     (rgba(255,255,255,0.7) in the dark theme), giving the user a clear
//     "this row is clickable" affordance without competing visually
//     with the active marker (`primary.main`, colored).
//   - The hover is implemented as a CSS child selector on the parent
//     hit-box (`&:hover .nav-rail-mark`) so the user only needs to hover
//     the generous 22x12 area, not the 3px-tall pill itself.
//   - The existing `transition: 'all 120ms ease'` on the pill already
//     covers background-color, so the brightness change is smooth with
//     no extra CSS.
//   - The orphan warning icon is intentionally NOT affected: it is a
//     warning glyph, already visually salient, not a "division".
//
// Windowing (v0.17.6):
//   - When the parent detects more than WINDOW_SIZE anchors, it slices
//     the full list before passing it here, and switches `showArrows`
//     to true. The rail then renders a compact up/down arrow above and
//     below the marker list.
//   - Arrows are IconButtons: clickable when there are hidden anchors
//     on their side (`hasHiddenAbove` / `hasHiddenBelow`), disabled
//     otherwise. Each click asks the parent to slide the window by up
//     to RAIL_SCROLL_STEP anchors.
//   - The arrow row height (ARROW_BOX_SIZE = 22px) matches the
//     corresponding row in SearchMatchBar so that both bars stay
//     row-aligned in their shared fixed container.

import { memo } from 'react';
import type { ReactNode } from 'react';
import { Box, IconButton, Tooltip } from '@mui/material';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import type { NavAnchor } from '../../utils/chatNavigation';
import { useLanguage } from '../../context/LanguageContext';

// Height of the arrow row. Must match the corresponding row height in
// SearchMatchBar so the two bars stay row-aligned.
const ARROW_BOX_SIZE = 22;

interface ChatNavRailProps {
  // The anchors to render, in feed order. When windowing is active
  // this is already the sliced window, NOT the full anchor list.
  anchors: NavAnchor[];
  // The id of the currently active anchor, or null when no anchor is
  // in the active band.
  activeId: string | null;
  // Called with the anchor id when the user clicks a marker.
  onNavigate: (anchorId: string) => void;
  // When false, the rail renders nothing. The parent decides whether
  // the rail is applicable; the responsive breakpoint is handled by
  // the parent's fixed container.
  visible?: boolean;
  // Windowing (v0.17.6): true when the parent has sliced the anchor
  // list because the total count exceeds the window size. When false,
  // no arrow rows are rendered.
  showArrows?: boolean;
  // Whether there are anchors hidden above the current window. Drives
  // the up arrow's enabled state.
  hasHiddenAbove?: boolean;
  // Whether there are anchors hidden below the current window. Drives
  // the down arrow's enabled state.
  hasHiddenBelow?: boolean;
  // Called when the user clicks the up arrow. The parent is expected
  // to slide the window up by up to RAIL_SCROLL_STEP anchors.
  onScrollUp?: () => void;
  // Called when the user clicks the down arrow. The parent is expected
  // to slide the window down by up to RAIL_SCROLL_STEP anchors.
  onScrollDown?: () => void;
}

const ChatNavRail = memo(function ChatNavRail({
  anchors,
  activeId,
  onNavigate,
  visible = true,
  showArrows = false,
  hasHiddenAbove = false,
  hasHiddenBelow = false,
  onScrollUp,
  onScrollDown,
}: ChatNavRailProps): ReactNode {
  const { t } = useLanguage();
  if (!visible || anchors.length === 0) {
    return null;
  }

  // Compact arrow control. Rendered as an IconButton so keyboard and
  // screen-reader affordances come for free; `disabled` handles both
  // the active/inactive visual state and the click suppression.
  const renderArrow = (
    direction: 'up' | 'down',
    active: boolean,
    onClick: (() => void) | undefined,
  ): ReactNode => {
    const Icon =
      direction === 'up' ? KeyboardArrowUpIcon : KeyboardArrowDownIcon;
    const label =
      direction === 'up' ? t('chat.showEarlierTurns') : t('chat.showLaterTurns');
    return (
      <IconButton
        size="small"
        disabled={!active}
        onClick={onClick}
        aria-label={label}
        sx={{
          width: ARROW_BOX_SIZE,
          height: ARROW_BOX_SIZE,
          minWidth: ARROW_BOX_SIZE,
          minHeight: ARROW_BOX_SIZE,
          p: 0,
          color: active ? 'text.secondary' : 'text.disabled',
          '&:hover': {
            bgcolor: active ? 'action.hover' : 'transparent',
          },
        }}
      >
        <Icon sx={{ fontSize: 18 }} />
      </IconButton>
    );
  };

  return (
    <Box
      component="nav"
      aria-label={t('chat.navigation')}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        gap: '8px',
      }}
    >
      {showArrows && renderArrow('up', hasHiddenAbove, onScrollUp)}
      {anchors.map((anchor) => {
        const isActive = anchor.id === activeId;
        const isOrphan = anchor.kind === 'orphanedAnswer';
        const anchorLabel = isOrphan
          ? t('navigation.orphanedAnswer', { index: anchor.orphanIndex ?? 1 })
          : anchor.label || t('navigation.emptyRequest');

        return (
          <Tooltip
            key={anchor.id}
            placement="left"
            arrow
            title={
              <Box
                sx={{
                  maxWidth: 260,
                  whiteSpace: 'normal',
                  wordBreak: 'break-word',
                  fontSize: 12,
                }}
              >
                {anchorLabel}
              </Box>
            }
          >
            <Box
              role="button"
              tabIndex={0}
              aria-label={anchorLabel}
              aria-current={isActive ? 'true' : undefined}
              onClick={() => onNavigate(anchor.id)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onNavigate(anchor.id);
                }
              }}
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                cursor: 'pointer',
                width: 22,
                height: 12,
                borderRadius: 1,
                transition: 'background-color 120ms ease',
                outline: 'none',
                '&:hover': {
                  bgcolor: 'action.hover',
                  '& .nav-rail-mark': {
                    bgcolor: isActive ? 'primary.main' : 'text.secondary',
                  },
                },
                '&:focus-visible': {
                  boxShadow: (theme) =>
                    `0 0 0 2px ${theme.palette.primary.main}`,
                },
              }}
            >
              {isOrphan ? (
                <WarningAmberOutlinedIcon
                  sx={{
                    fontSize: 13,
                    mr: 0.25,
                    color: isActive ? 'warning.dark' : 'warning.main',
                  }}
                />
              ) : (
                <Box
                  className="nav-rail-mark"
                  sx={{
                    width: isActive ? 14 : 8,
                    height: 3,
                    mr: 0.25,
                    borderRadius: 2,
                    bgcolor: isActive ? 'primary.main' : '#4C4C4C',
                    transition: 'all 120ms ease',
                  }}
                />
              )}
            </Box>
          </Tooltip>
        );
      })}
      {showArrows && renderArrow('down', hasHiddenBelow, onScrollDown)}
    </Box>
  );
});

export default ChatNavRail;