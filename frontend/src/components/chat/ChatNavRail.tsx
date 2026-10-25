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
// Positioning (updated):
//   - The FIXED positioning is now owned by the parent (ChatPage) so
//     that ChatNavRail can share a single fixed flex container with the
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
// Hover highlight for inactive markers (v0.15.2):
//   - Inactive pill markers use the dim `divider` color by default.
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

import { memo } from 'react';
import type { ReactNode } from 'react';
import { Box, Tooltip } from '@mui/material';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import type { NavAnchor } from '../../utils/chatNavigation';

interface ChatNavRailProps {
  // The anchors to render, in feed order.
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
}

const ChatNavRail = memo(function ChatNavRail({
  anchors,
  activeId,
  onNavigate,
  visible = true,
}: ChatNavRailProps): ReactNode {
  if (!visible || anchors.length === 0) {
    return null;
  }

  return (
    <Box
      component="nav"
      aria-label="Chat navigation"
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        gap: '4px',
      }}
    >
      {anchors.map((anchor) => {
        const isActive = anchor.id === activeId;
        const isOrphan = anchor.kind === 'orphanedAnswer';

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
                {anchor.label}
              </Box>
            }
          >
            <Box
              role="button"
              tabIndex={0}
              aria-label={anchor.label}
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
                  // Brighten the inactive pill marker on hover. The
                  // active marker stays `primary.main` (no-op here);
                  // the hover only affects the dim `divider` state.
                  // Scoped to `.nav-rail-mark` so the orphan warning
                  // icon is not affected.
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
                    bgcolor: isActive ? 'primary.main' : 'divider',
                    transition: 'all 120ms ease',
                  }}
                />
              )}
            </Box>
          </Tooltip>
        );
      })}
    </Box>
  );
});

export default ChatNavRail;