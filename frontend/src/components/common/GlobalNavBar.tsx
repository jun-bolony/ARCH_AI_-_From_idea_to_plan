// Minimal top navigation bar.
//
// Left: the app brand.
// Center: the session metrics dashboard (SessionDashboard).
// Right: a group of action buttons (Prompt, Filter, Mermaid), a group
// of import/export buttons, and the GitHub link.
//
// v0.16.2: the SessionDashboard was moved here from ChatPage so the
// aggregate metrics live in the top bar. Both props come from AppShell
// (the lifted owner of the messages state).
//
// v0.16.3: layout props (alignItems, justifyContent) moved into `sx` to
// comply with MUI v9 rules and prevent React DOM attribute warnings.
//
// v0.16.9: action buttons moved from ChatPage's Top Toolbar to here.
// They are grouped with consistent gaps: [Tune, Filter, Diagram],
// [Import, Export], [GitHub].
//
// v0.17.5: the streaming Stop button was removed from this bar. It now
// lives inside ChatInput, replacing the send control while a response
// is being generated. `isStreaming` is still accepted here because it
// drives the disabled state of the remaining toolbar actions.
//
// Language switching is intentionally not included here; it will be
// wired in when the i18n stage (Stage 12) lands.
import {
  Badge,
  Box,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import FilterListIcon from '@mui/icons-material/FilterList';
import GitHubIcon from '@mui/icons-material/GitHub';
import TuneIcon from '@mui/icons-material/Tune';
import type { ReactNode } from 'react';
import SessionDashboard from '../chat/SessionDashboard';
import type { SessionStats } from '../chat/SessionDashboard';
import ImportMenu from '../chat/ImportMenu';
import type { ImportResult } from '../../utils/importFormats';

// TODO: update the URL if the public repository moves.
const GITHUB_URL = 'https://github.com/jun-bolony/Architector_AI';

interface GlobalNavBarProps {
  sessionStats: SessionStats | null;
  personalized: boolean;
  // Toolbar actions lifted from ChatPage
  isStreaming: boolean;
  messagesLength: number;
  onToggleFilters: () => void;
  activeFilterCount: number;
  isFilterSidebarOpen: boolean;
  onOpenMermaidDialog: () => void;
  hasMermaidCode: boolean;
  onMainExportClick: () => void;
  onImport: (result: ImportResult) => void;
  onImportError: (message: string) => void;
  onOpenPromptDialog: () => void;
}

function GlobalNavBar({
  sessionStats,
  personalized,
  isStreaming,
  messagesLength,
  onToggleFilters,
  activeFilterCount,
  isFilterSidebarOpen,
  onOpenMermaidDialog,
  hasMermaidCode,
  onMainExportClick,
  onImport,
  onImportError,
  onOpenPromptDialog,
}: GlobalNavBarProps): ReactNode {
  return (
    <Box
      component="header"
      sx={{
        px: 2,
        minHeight: 48,
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 2,
        borderBottom: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
        flexShrink: 0,
        boxSizing: 'border-box',
      }}
    >
      {/* Brand container fixed width to balance the right side */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          minWidth: 180,
        }}
      >
        <Typography
          variant="subtitle1"
          component="span"
          sx={{
            fontWeight: 700,
            letterSpacing: 0.3,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          AI Project Architect
        </Typography>
      </Box>

      {/* Center dashboard */}
      <Stack
        direction="row"
        sx={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {sessionStats ? (
          <SessionDashboard
            personalized={personalized}
            stats={sessionStats}
          />
        ) : null}
      </Stack>

      {/* Right actions container */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          minWidth: 180,
          gap: 4, // Consistent gap between groups
        }}
      >
        {/* Group 3: Prompt, Filters, Diagram */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Tooltip title="System prompt">
            <span>
              <IconButton
                size="small"
                onClick={onOpenPromptDialog}
                disabled={isStreaming}
              >
                <TuneIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>

          <Tooltip title="Toggle filters">
            <span>
              <Badge badgeContent={activeFilterCount} color="primary">
                <IconButton
                  size="small"
                  onClick={onToggleFilters}
                  aria-expanded={isFilterSidebarOpen}
                  disabled={isStreaming || messagesLength === 0}
                >
                  <FilterListIcon fontSize="small" />
                </IconButton>
              </Badge>
            </span>
          </Tooltip>

          <Tooltip
            title={
              hasMermaidCode
                ? 'View architecture diagram'
                : 'No plan available to visualize'
            }
          >
            <span>
              <IconButton
                size="small"
                onClick={onOpenMermaidDialog}
                disabled={isStreaming || !hasMermaidCode}
              >
                <AccountTreeOutlinedIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        </Box>

        {/* Group 2: Import, Export */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <ImportMenu
            disabled={isStreaming}
            onImport={onImport}
            onImportError={onImportError}
          />
          <Tooltip title="Export">
            <span>
              <IconButton
                size="small"
                onClick={onMainExportClick}
                disabled={isStreaming || messagesLength === 0}
              >
                <DownloadOutlinedIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        </Box>

        {/* Group 1: GitHub */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Tooltip title="View on GitHub">
            <IconButton
              component="a"
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              size="small"
              aria-label="View source on GitHub"
            >
              <GitHubIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>
    </Box>
  );
}

export default GlobalNavBar;