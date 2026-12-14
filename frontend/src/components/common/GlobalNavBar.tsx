// Minimal top navigation bar.
//
// Left: the ARCH brand and a reserved icon slot.
// Center: a session dashboard drawer that slides down from the top edge.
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
// The session dashboard uses a translucent drawer surface and persists
// only its expanded/collapsed preference in localStorage.
//
// The language selector is anchored to the main workspace so it aligns
// with the page search control while sharing the navbar action edge.
import {
  Badge,
  Box,
  IconButton,
  Tooltip,
  Typography,
} from '@mui/material';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import FilterListIcon from '@mui/icons-material/FilterList';
import GitHubIcon from '@mui/icons-material/GitHub';
import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded';
import KeyboardArrowUpRoundedIcon from '@mui/icons-material/KeyboardArrowUpRounded';
import TuneIcon from '@mui/icons-material/Tune';
import { useState } from 'react';
import type { ReactNode } from 'react';
import SessionDashboard from '../chat/SessionDashboard';
import { useLanguage } from '../../context/LanguageContext';
import type { SessionStats } from '../chat/SessionDashboard';
import ImportMenu from '../chat/ImportMenu';
import type { ImportResult } from '../../utils/importFormats';
import { GLASS_SURFACE_OPACITY, glassBackdropSx } from '../../styles/glass';
import {
  loadSessionDashboardExpanded,
  saveSessionDashboardExpanded,
} from '../../utils/sessionDashboardStorage';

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
  const [isDashboardExpanded, setIsDashboardExpanded] = useState(
    loadSessionDashboardExpanded,
  );

  const handleToggleDashboard = (): void => {
    const nextExpanded = !isDashboardExpanded;
    setIsDashboardExpanded(nextExpanded);
    saveSessionDashboardExpanded(nextExpanded);
  };

  const dashboardToggleLabel = t(
    isDashboardExpanded
      ? 'nav.hideSessionDashboard'
      : 'nav.showSessionDashboard',
  );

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

      {/* Session dashboard: hidden above the viewport until expanded. */}
      {sessionStats ? (
        <Box
          sx={{
            display: { xs: 'none', md: 'flex' },
            flexDirection: 'column',
            alignItems: 'center',
            position: 'absolute',
            top: 0,
            left: '50%',
            zIndex: (theme) => theme.zIndex.appBar + 1,
            transform: isDashboardExpanded
              ? 'translate(-50%, 0)'
              : 'translate(-50%, calc(-100% + 14px))',
            transition: 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)',
            willChange: 'transform',
            '&:hover .session-dashboard-toggle, &:focus-within .session-dashboard-toggle': {
              opacity: 1,
              pointerEvents: 'auto',
            },
            '& .session-dashboard-toggle': {
              opacity: isDashboardExpanded ? 0 : 1,
              pointerEvents: isDashboardExpanded ? 'none' : 'auto',
              transition: 'opacity 160ms ease',
            },
            '@media (prefers-reduced-motion: reduce)': {
              transition: 'none',
              '& .session-dashboard-toggle': { transition: 'none' },
            },
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              px: 0.75,
              py: 0.2,
              minWidth: 0,
              maxWidth: 'calc(100vw - 32px)',
              boxSizing: 'border-box',
              overflow: 'hidden',
              border: '1px solid rgba(180, 211, 238, 0.3)',
              borderBottom: 0,
              borderRadius: '0 0 7px 7px',
              background:
                `linear-gradient(108deg, rgba(5, 34, 65, ${GLASS_SURFACE_OPACITY}) 0%, rgba(3, 27, 54, ${GLASS_SURFACE_OPACITY}) 100%)`,
              ...glassBackdropSx,
              boxShadow: '0 8px 20px rgba(0, 10, 24, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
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
          <Tooltip title={dashboardToggleLabel} placement="bottom" arrow>
            <IconButton
              className="session-dashboard-toggle"
              onClick={handleToggleDashboard}
              aria-label={dashboardToggleLabel}
              aria-expanded={isDashboardExpanded}
              size="small"
              sx={{
                width: 136,
                height: 18,
                minHeight: 18,
                p: 0,
                color: 'rgba(232, 243, 252, 0.3)',
                background: 'transparent',
                backgroundColor: 'transparent',
                border: 0,
                borderRadius: 0,
                boxShadow: 'none',
                backdropFilter: 'none',
                WebkitBackdropFilter: 'none',
                '&:hover': {
                  color: '#ffffff',
                  background: 'transparent',
                  backgroundColor: 'transparent',
                  boxShadow: 'none',
                },
                '&:focus-visible': {
                  outline: '2px solid #91d9f2',
                  outlineOffset: 2,
                },
              }}
            >
              {isDashboardExpanded ? (
                <KeyboardArrowUpRoundedIcon sx={{ fontSize: 30 }} />
              ) : (
                <KeyboardArrowDownRoundedIcon sx={{ fontSize: 30 }} />
              )}
            </IconButton>
          </Tooltip>
        </Box>
      ) : null}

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
              <Badge
                badgeContent={activeFilterCount}
                color="primary"
                anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
              >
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
