// frontend/src/components/chat/MessageMetricsBar.tsx
//
// Stage 9: a compact metrics strip rendered below each finished
// assistant response. Shows the measured latency, the total token
// count (with a tooltip containing the prompt / completion breakdown),
// and a pair of thumbs up / thumbs down buttons.
//
// Regenerate (post-Stage 15): an optional refresh button is rendered
// next to the rating buttons. It is controlled by two optional props:
//   - onRegenerate: invoked when the user clicks the button. When this
//     prop is undefined, the button is not rendered at all (safe
//     fallback for any caller that does not want regeneration).
//   - canRegenerate: when explicitly false, the button is rendered but
//     disabled, with a tooltip explaining why. This is used for
//     orphaned assistant responses whose paired user request no longer
//     exists in the session.
//
// The component is purely presentational: it owns no application
// state. The rating value lives in UIMessage.feedback and is
// controlled by the parent through the onFeedback callback. The
// regenerate button is a fire-and-forget trigger; all state changes
// happen in ChatPage.
//
// The internal MessageFeedback values are unchanged from the earlier
// Save / Dismiss buttons: 'saved' is the thumbs-up state and
// 'dismissed' is the thumbs-down state. Clicking an already-active
// button clears the rating (onFeedback(undefined)), matching the
// toggle behavior of the original implementation.
//
// Layout update:
//   - Thumbs up / down are grouped in the left grid column.
//   - Metrics stay in a dedicated center column on every screen size.
//   - Desktop action buttons remain grouped on the right.
//   - On narrow screens, utility actions move into a MoreVert menu.
//   - Existing action callbacks and disabled states are preserved.
//
// v0.17.0:
//   - Action buttons color changed to 'inherit' to match inactive
//     thumbs up/down buttons.
//   - Gap between action buttons reduced from 0.5 to 0.33.
// v0.18.17:
//   - Action buttons are reduced to 20px targets with 14px icons.
//   - A plan-only architecture diagram action is available between Copy
//     and Regenerate.

import { useState } from 'react';
import {
  Box,
  IconButton,
  ListItemIcon,
  Menu,
  MenuItem,
  Tooltip,
  Typography,
} from '@mui/material';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import ThumbDownOutlinedIcon from '@mui/icons-material/ThumbDownOutlined';
import ThumbUpOutlinedIcon from '@mui/icons-material/ThumbUpOutlined';
import type { MessageFeedback, MessageMetrics } from '../../types/chat';
import { formatLatency } from '../../pages/chatPageHelpers';
import { useLanguage } from '../../context/LanguageContext';

const compactIconButtonSx = {
  p: '3px',
  flexShrink: 0,
  '& .MuiSvgIcon-root': {
    fontSize: '20px',
  },
};

const actionMenuPaperSx = {
  mt: 0.5,
  minWidth: 216,
  color: '#f5f8fc',
  border: '1px solid rgba(151, 190, 226, 0.24)',
  borderRadius: '12px',
  background: 'rgba(7, 30, 54, 0.94)',
  backdropFilter: 'blur(18px)',
  boxShadow: '0 12px 30px rgba(0, 10, 26, 0.28)',
  '& .MuiMenuItem-root': {
    gap: 1,
    minHeight: 38,
    color: '#edf5fc',
  },
  '& .MuiMenuItem-root:hover': {
    backgroundColor: 'rgba(142, 189, 231, 0.14)',
  },
  '& .MuiMenuItem-root.Mui-disabled': {
    opacity: 0.45,
  },
  '& .MuiListItemIcon-root': {
    minWidth: 28,
    color: 'inherit',
  },
};

interface MessageMetricsBarProps {
  metrics: MessageMetrics;
  feedback?: MessageFeedback;
  onFeedback: (feedback: MessageFeedback | undefined) => void;
  // Regenerate trigger. When undefined, the button is not rendered.
  onRegenerate?: () => void;
  // When explicitly false, the regenerate button is rendered but
  // disabled (e.g. orphaned assistant with no paired user request).
  // When true or undefined, the button is enabled.
  canRegenerate?: boolean;
  // Action triggers for copy, export and delete.
  onCopy?: () => void;
  // Opens the architecture diagram for this specific plan.
  onOpenDiagram?: () => void;
  onExport?: () => void;
  onDelete?: () => void;
}

export default function MessageMetricsBar({
  metrics,
  feedback,
  onFeedback,
  onRegenerate,
  canRegenerate,
  onCopy,
  onOpenDiagram,
  onExport,
  onDelete,
}: MessageMetricsBarProps) {
  const { t } = useLanguage();
  const [actionsAnchorEl, setActionsAnchorEl] = useState<HTMLElement | null>(
    null,
  );

  // Clicking an active button clears the rating. Otherwise it sets the
  // corresponding state.
  const handleLike = (): void => {
    onFeedback(feedback === 'saved' ? undefined : 'saved');
  };

  const handleDislike = (): void => {
    onFeedback(feedback === 'dismissed' ? undefined : 'dismissed');
  };

  const handleMenuAction = (action?: () => void): void => {
    setActionsAnchorEl(null);
    action?.();
  };

  const regenerateDisabled = canRegenerate === false;
  const hasUtilityActions = Boolean(
    onCopy || onOpenDiagram || onRegenerate || onExport || onDelete,
  );

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
        alignItems: 'center',
        mt: 0.5,
        px: 1,
        width: '100%',
        minWidth: 0,
        boxSizing: 'border-box',
        color: 'text.secondary',
      }}
    >
      {/* Left side: Rating buttons */}
      <Box
        className="assistant-action-buttons"
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifySelf: 'start',
          minWidth: 0,
          gap: 0.5,
        }}
      >
        <Tooltip title={t('metrics.helpful')}>
          <IconButton
            size="small"
            onClick={handleLike}
            aria-label={t('metrics.markHelpful')}
            sx={{
              ...compactIconButtonSx,
              color: feedback === 'saved' ? 'success.main' : 'inherit',
            }}
          >
            <ThumbUpOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>

        <Tooltip title={t('metrics.notHelpful')}>
          <IconButton
            size="small"
            onClick={handleDislike}
            aria-label={t('metrics.markNotHelpful')}
            sx={{
              ...compactIconButtonSx,
              color: feedback === 'dismissed' ? 'error.main' : 'inherit',
            }}
          >
            <ThumbDownOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>

      {/* Center: Metrics */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          justifySelf: 'center',
          gap: 1,
          minWidth: 'max-content',
          whiteSpace: 'nowrap',
        }}
      >
        <Typography variant="caption">
          {formatLatency(metrics.latencyMs)}
        </Typography>

        <Typography variant="caption" sx={{ opacity: 0.5 }}>
          ·
        </Typography>

        <Tooltip
          title={t('metrics.promptCompletion', {
            prompt: metrics.promptTokens,
            completion: metrics.completionTokens,
          })}
        >
          <Typography variant="caption">
            {metrics.totalTokens.toLocaleString()} {t('metrics.tokens')}
          </Typography>
        </Tooltip>
      </Box>

      {/* Right side: Desktop actions and the narrow-screen action menu */}
      <Box
        className="assistant-action-buttons"
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifySelf: 'end',
          justifyContent: 'flex-end',
          minWidth: 0,
          gap: 0.16,
        }}
      >
        <Box
          sx={{
            display: { xs: 'none', sm: 'flex' },
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 0.16,
            minWidth: 0,
            flexWrap: 'nowrap',
          }}
        >
          {onCopy ? (
            <Tooltip title={t('metrics.copyAsMarkdown')}>
              <IconButton
                size="small"
                onClick={onCopy}
                aria-label={t('metrics.copyAsMarkdown')}
                sx={{ ...compactIconButtonSx, color: 'inherit' }}
              >
                <ContentCopyOutlinedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          ) : null}

          {onOpenDiagram ? (
            <Tooltip title={t('nav.viewArchitectureDiagram')}>
              <IconButton
                size="small"
                onClick={onOpenDiagram}
                aria-label={t('nav.viewArchitectureDiagram')}
                sx={{ ...compactIconButtonSx, color: 'inherit' }}
              >
                <AccountTreeOutlinedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          ) : null}

          {onRegenerate ? (
            <Tooltip
              title={
                regenerateDisabled
                  ? t('metrics.noMatchingRequest')
                  : t('metrics.regenerateResponse')
              }
            >
              <span>
                <IconButton
                  size="small"
                  onClick={onRegenerate}
                  disabled={regenerateDisabled}
                  aria-label={
                    regenerateDisabled
                      ? t('metrics.regenerateDisabled')
                      : t('metrics.regenerateResponse')
                  }
                  sx={{ ...compactIconButtonSx, color: 'inherit' }}
                >
                  <RefreshOutlinedIcon fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
          ) : null}

          {onExport ? (
            <Tooltip title={t('metrics.exportThisMessage')}>
              <IconButton
                size="small"
                onClick={onExport}
                aria-label={t('metrics.exportThisMessage')}
                sx={{ ...compactIconButtonSx, color: 'inherit' }}
              >
                <DownloadOutlinedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          ) : null}

          {onDelete ? (
            <Tooltip title={t('chat.deleteMessage')}>
              <IconButton
                size="small"
                onClick={onDelete}
                aria-label={t('chat.deleteMessage')}
                sx={{ ...compactIconButtonSx, color: 'inherit' }}
              >
                <DeleteOutlinedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          ) : null}
        </Box>

        {hasUtilityActions ? (
          <Tooltip title={t('metrics.moreActions')}>
            <IconButton
              size="small"
              aria-label={t('metrics.moreActions')}
              aria-haspopup="menu"
              aria-expanded={Boolean(actionsAnchorEl)}
              onClick={(event) => setActionsAnchorEl(event.currentTarget)}
              sx={{
                ...compactIconButtonSx,
                color: 'inherit',
                display: { xs: 'inline-flex', sm: 'none' },
              }}
            >
              <MoreVertIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        ) : null}

        <Menu
          anchorEl={actionsAnchorEl}
          open={Boolean(actionsAnchorEl)}
          onClose={() => setActionsAnchorEl(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          slotProps={{
            paper: {
              sx: actionMenuPaperSx,
            },
          }}
        >
          {onCopy ? (
            <MenuItem onClick={() => handleMenuAction(onCopy)}>
              <ListItemIcon>
                <ContentCopyOutlinedIcon fontSize="small" />
              </ListItemIcon>
              {t('metrics.copyAsMarkdown')}
            </MenuItem>
          ) : null}

          {onOpenDiagram ? (
            <MenuItem onClick={() => handleMenuAction(onOpenDiagram)}>
              <ListItemIcon>
                <AccountTreeOutlinedIcon fontSize="small" />
              </ListItemIcon>
              {t('nav.viewArchitectureDiagram')}
            </MenuItem>
          ) : null}

          {onRegenerate ? (
            <MenuItem
              disabled={regenerateDisabled}
              onClick={() => handleMenuAction(onRegenerate)}
            >
              <ListItemIcon>
                <RefreshOutlinedIcon fontSize="small" />
              </ListItemIcon>
              {t('metrics.regenerateResponse')}
            </MenuItem>
          ) : null}

          {onExport ? (
            <MenuItem onClick={() => handleMenuAction(onExport)}>
              <ListItemIcon>
                <DownloadOutlinedIcon fontSize="small" />
              </ListItemIcon>
              {t('metrics.exportThisMessage')}
            </MenuItem>
          ) : null}

          {onDelete ? (
            <MenuItem onClick={() => handleMenuAction(onDelete)}>
              <ListItemIcon>
                <DeleteOutlinedIcon fontSize="small" />
              </ListItemIcon>
              {t('chat.deleteMessage')}
            </MenuItem>
          ) : null}
        </Menu>
      </Box>
    </Box>
  );
}
