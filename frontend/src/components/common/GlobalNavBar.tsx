// Minimal top navigation bar.
//
// Left: the app brand. Right: a link to the project source on GitHub.
// Language switching is intentionally not included here; it will be
// wired in when the i18n stage (Stage 12) lands. A full-height flex
// layout in App.tsx reserves the horizontal band for this bar, so this
// component only needs to define its own content and a bottom divider.
import { Box, IconButton, Tooltip, Typography } from '@mui/material';
import GitHubIcon from '@mui/icons-material/GitHub';
import type { ReactNode } from 'react';

// TODO: update the URL if the public repository moves.
const GITHUB_URL = 'https://github.com/jun-bolony/AI-Project-Architect';

function GlobalNavBar(): ReactNode {
  return (
    <Box
      component="header"
      sx={{
        px: 2,
        minHeight: 48,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 2,
        borderBottom: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
        flexShrink: 0,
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
  );
}

export default GlobalNavBar;