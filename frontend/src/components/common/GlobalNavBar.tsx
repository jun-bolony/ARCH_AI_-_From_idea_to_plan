// Minimal top navigation bar.
//
// Left: the ARCH brand and a reserved icon slot.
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
// Visual refresh: the navigation bar adopts the ARCH visual identity.
// The brand mark is loaded from /arch-mark.png in the public directory.
// The session dashboard is displayed on its own translucent dark surface.
//
// The language selector is anchored to the main workspace so it aligns
// with the page search control while sharing the navbar action edge.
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
import { useLanguage } from '../../context/LanguageContext';
import type { SessionStats } from '../chat/SessionDashboard';
import ImportMenu from '../chat/ImportMenu';
import type { ImportResult } from '../../utils/importFormats';
import { GLASS_SURFACE_OPACITY, glassBackdropSx } from '../../styles/glass';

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
  const { t } = useLanguage();
  return (
    <Box
      component="header"
      sx={{
        px: 2,
        height: 'var(--global-nav-bar-height, 38px)',
        minHeight: 'var(--global-nav-bar-height, 38px)',
        maxHeight: 'var(--global-nav-bar-height, 38px)',
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 2,
        borderBottom: '1px solid rgba(210, 231, 248, 0.3)',
        background:
          `linear-gradient(105deg, rgba(86, 108, 136, ${GLASS_SURFACE_OPACITY}) 0%, rgba(5, 38, 79, ${GLASS_SURFACE_OPACITY}) 50%, rgba(0, 20, 30, ${GLASS_SURFACE_OPACITY}) 100%)`,
        ...glassBackdropSx,
        boxShadow: [
          '0 8px 26px rgba(0, 10, 24, 0.16)',
          'inset 0 1px 0 rgba(255, 255, 255, 0.12)',
        ].join(', '),
        position: 'relative',
        zIndex: (theme) => theme.zIndex.appBar,
        flexShrink: 0,
        boxSizing: 'border-box',
        color: '#f5f8fc',
      }}
    >
      {/* Brand container shares flexible space with the right actions. */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          minWidth: 180,
          flex: '1 1 0',
          gap: 0,
        }}
      >
        {/* The brand asset is served from the frontend public directory. */}
        <Box
          component="img"
          src="/arch-mark.png"
          alt=""
          aria-hidden="true"
          sx={{
            display: 'block',
            width: 40,
            height: 38,
            objectFit: 'contain',
            flex: '0 0 30px',
          }}
        />
        <Typography
          variant="subtitle1"
          component="span"
          sx={{
            color: '#f7f9fc',
            fontFamily: '"Roboto Condensed", "Arial Narrow", sans-serif',
            fontSize: 17,
            fontWeight: 1200,
            letterSpacing: -0.35,
            lineHeight: 1,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          ARCH
        </Typography>
      </Box>

      {/* Center dashboard */}
      <Stack
        direction="row"
        sx={{
          flex: '0 1 auto',
          minWidth: 0,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {sessionStats ? (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              px: 0.75,
              py: 0.2,
              minWidth: 0,
              maxWidth: '100%',
              boxSizing: 'border-box',
              overflow: 'hidden',
              border: '1px solid rgba(180, 211, 238, 0.3)',
              borderRadius: '5px',
              background:
                `linear-gradient(108deg, rgba(5, 34, 65, ${GLASS_SURFACE_OPACITY}) 0%, rgba(3, 27, 54, ${GLASS_SURFACE_OPACITY}) 100%)`,
              ...glassBackdropSx,
              boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08)',
              color: '#f5f8fc',
              whiteSpace: 'nowrap',
              '& .MuiTypography-root': {
                color: '#f5f8fc',
              },
            }}
          >
            <SessionDashboard
              personalized={personalized}
              stats={sessionStats}
            />
          </Box>
        ) : null}
      </Stack>

      {/* Right actions container */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          minWidth: 180,
          flex: '1 1 0',
          gap: 2,
          '& .MuiIconButton-root': {
            color: 'rgba(247, 250, 255, 0.92)',
            borderRadius: '5px',
            width: 30,
            height: 30,
            '&:hover': {
              backgroundColor: 'rgba(226, 239, 252, 0.14)',
            },
            '&.Mui-disabled': {
              color: 'rgba(229, 238, 248, 0.32)',
            },
          },
        }}
      >
        {/* Group 3: Prompt, Filters, Diagram */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Tooltip title={t('nav.systemPrompt')}>
            <span>
              <IconButton
                size="small"
                onClick={onOpenPromptDialog}
                disabled={isStreaming}
                aria-label={t('nav.systemPrompt')}
              >
                <TuneIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>

          <Tooltip title={t('nav.toggleFilters')}>
            <span>
              <Badge badgeContent={activeFilterCount} color="primary">
                <IconButton
                  size="small"
                  onClick={onToggleFilters}
                  aria-expanded={isFilterSidebarOpen}
                  aria-label={t('nav.toggleFilters')}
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
                ? t('nav.viewArchitectureDiagram')
                : t('nav.noPlanAvailable')
            }
          >
            <span>
              <IconButton
                size="small"
                onClick={onOpenMermaidDialog}
                disabled={isStreaming || !hasMermaidCode}
                aria-label={t('nav.viewArchitectureDiagram')}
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
          <Tooltip title={t('nav.export')}>
            <span>
              <IconButton
                size="small"
                onClick={onMainExportClick}
                disabled={isStreaming || messagesLength === 0}
                aria-label={t('nav.export')}
              >
                <DownloadOutlinedIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        </Box>

        {/* Group 1: GitHub */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Tooltip title={t('nav.viewOnGitHub')}>
            <IconButton
              component="a"
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              size="small"
              aria-label={t('nav.viewSourceOnGitHub')}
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
