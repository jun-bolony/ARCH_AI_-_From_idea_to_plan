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
//   - The rail is pinned to the RIGHT edge of the viewport (right: 16)
//     rather than to the left edge of the centered message container.
//     On every lg+ screen width the centered Container(maxWidth="md")
//     leaves enough room on the right, so the rail never overlaps the
//     feed content. On smaller screens the rail is hidden entirely
//     via the sx display breakpoint.
//   - The rail is additionally hidden by the parent while the user is
//     in selection mode (checkboxes take over the left edge in that
//     mode) and while the feed is empty or contains a single turn.
//   - Tooltips open to the LEFT (placement="left"), toward the feed,
//     so a long request preview is not clipped by the viewport edge.
//   - z-index is one below the MUI Drawer, so an open FilterSidebar
//     covers the rail rather than fighting it for the same space.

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
  // the rail is applicable. Screen-size hiding is handled separately
  // via sx and does not depend on this prop.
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
        position: 'fixed',
        // Pin the rail to the right edge of the viewport, away from the
        // centered message container. This prevents the rail from
        // overlapping the feed content on any screen width.
        right: 16,
        top: '50%',
        transform: 'translateY(-50%)',
        display: { xs: 'none', lg: 'flex' },
        flexDirection: 'column',
        alignItems: 'flex-end',
        gap: '4px',
        maxHeight: '70vh',
        overflowY: 'auto',
        py: 1,
        zIndex: (theme) => theme.zIndex.drawer - 1,
        // The rail is a thin, chrome-free strip: no scrollbar, no
        // background of its own. The markers themselves are the
        // interactive surface.
        '&::-webkit-scrollbar': { width: 0 },
        scrollbarWidth: 'none',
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