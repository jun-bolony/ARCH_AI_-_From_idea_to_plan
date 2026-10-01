// Export menu for the chat session (Stage 10: export to working
// artifacts; extended with a selection-mode variant).
//
// Renders the export dropdown. Two rendering variants are supported:
//
//   - variant="icon"   (default): a compact IconButton with the download
//                      icon. Used as the per-message export trigger in
//                      the normal (non-selection) chat mode.
//   - variant="button": a full Button labelled "Export" with the same
//                      download icon. Used as the transformed Send
//                      button inside selection mode.
//
// Six export options are offered. Each option produces a working
// artifact either from the messages array passed in (which ChatPage
// filters down to the current selection when the caller is in selection
// mode) or from the last parsed plan inside that array:
//
//   - Session as Markdown  : transcript, plans rendered as Markdown
//   - Session as JSON      : raw UIMessage[] (round-trippable)
//   - Last plan as README.md
//   - Last plan as schema.sql
//   - Last plan as openapi.yaml
//   - Last plan as Mermaid diagram (architecture.mmd)
//
// The menu trigger is disabled while a response is streaming or when the
// messages array is empty. Plan-specific options are disabled when no
// successfully parsed plan exists inside the provided messages array.
//
// After a successful export the optional onAfterExport callback is
// invoked, which ChatPage uses to leave selection mode.

import { useState } from 'react';
import type { MouseEvent } from 'react';
import {
  Button,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Tooltip,
} from '@mui/material';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import ApiOutlinedIcon from '@mui/icons-material/ApiOutlined';
import ArticleOutlinedIcon from '@mui/icons-material/ArticleOutlined';
import DataObjectOutlinedIcon from '@mui/icons-material/DataObjectOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import StorageOutlinedIcon from '@mui/icons-material/StorageOutlined';
import { saveTextFile } from '../../utils/fileExport';
import {
  findLastPlan,
  planToMermaid,
  planToOpenApi,
  planToReadme,
  planToSql,
  sessionToJson,
  sessionToMarkdown,
} from '../../utils/exportFormats';
import type { UIMessage } from '../../types/chat';

interface ExportMenuProps {
  messages: UIMessage[];
  disabled?: boolean;
  onAfterExport?: () => void;
  variant?: 'icon' | 'button';
}

export default function ExportMenu({
  messages,
  disabled,
  onAfterExport,
  variant = 'icon',
}: ExportMenuProps) {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const open = Boolean(anchorEl);

  const handleOpen = (event: MouseEvent<HTMLElement>): void => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = (): void => {
    setAnchorEl(null);
  };

  const hasMessages = messages.length > 0;
  const lastPlan = findLastPlan(messages);
  const hasPlan = lastPlan !== null;

  // Closes the menu, hands the content over to saveTextFile, then
  // notifies the caller (used by ChatPage to leave selection mode).
  // Errors are logged but never surfaced through the chat's
  // ErrorSnackbar, because a failed export is not a chat failure.
  const triggerExport = (
    filename: string,
    content: string,
    mimeType: string,
  ): void => {
    handleClose();
    void saveTextFile(filename, content, mimeType).catch((err) => {
      // eslint-disable-next-line no-console
      console.error('[Export Error]', err);
    });
    onAfterExport?.();
  };

  const exportSessionMarkdown = (): void => {
    triggerExport(
      `ai-project-architect-session-${Date.now()}.md`,
      sessionToMarkdown(messages),
      'text/markdown',
    );
  };

  const exportSessionJson = (): void => {
    triggerExport(
      `ai-project-architect-session-${Date.now()}.json`,
      sessionToJson(messages),
      'application/json',
    );
  };

  const exportReadme = (): void => {
    if (!lastPlan) {
      return;
    }
    triggerExport('README.md', planToReadme(lastPlan), 'text/markdown');
  };

  const exportSql = (): void => {
    if (!lastPlan) {
      return;
    }
    triggerExport('schema.sql', planToSql(lastPlan), 'application/sql');
  };

  const exportOpenApi = (): void => {
    if (!lastPlan) {
      return;
    }
    triggerExport('openapi.yaml', planToOpenApi(lastPlan), 'application/yaml');
  };

  const exportMermaid = (): void => {
    if (!lastPlan) {
      return;
    }
    triggerExport('architecture.mmd', planToMermaid(lastPlan), 'text/plain');
  };

  const triggerDisabled = disabled || !hasMessages;

  return (
    <>
      {variant === 'button' ? (
        <Button
          variant="contained"
          color="primary"
          onClick={handleOpen}
          startIcon={<DownloadOutlinedIcon />}
          disabled={triggerDisabled}
          aria-haspopup="true"
          aria-expanded={open ? 'true' : undefined}
          aria-label="Export selected messages"
          sx={{ whiteSpace: 'nowrap' }}
        >
          Export
        </Button>
      ) : (
        <Tooltip title="Export this message">
          <span>
            <IconButton
              size="small"
              onClick={handleOpen}
              aria-label="Export this message"
              aria-haspopup="true"
              aria-expanded={open ? 'true' : undefined}
              disabled={triggerDisabled}
            >
              <DownloadOutlinedIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
      )}
      <Menu anchorEl={anchorEl} open={open} onClose={handleClose}>
        <MenuItem onClick={exportSessionMarkdown}>
          <ListItemIcon>
            <DescriptionOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Session as Markdown</ListItemText>
        </MenuItem>
        <MenuItem onClick={exportSessionJson}>
          <ListItemIcon>
            <DataObjectOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Session as JSON</ListItemText>
        </MenuItem>
        <MenuItem onClick={exportReadme} disabled={!hasPlan}>
          <ListItemIcon>
            <ArticleOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Last plan as README.md</ListItemText>
        </MenuItem>
        <MenuItem onClick={exportSql} disabled={!hasPlan}>
          <ListItemIcon>
            <StorageOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Last plan as schema.sql</ListItemText>
        </MenuItem>
        <MenuItem onClick={exportOpenApi} disabled={!hasPlan}>
          <ListItemIcon>
            <ApiOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Last plan as openapi.yaml</ListItemText>
        </MenuItem>
        <MenuItem onClick={exportMermaid} disabled={!hasPlan}>
          <ListItemIcon>
            <AccountTreeOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Last plan as Mermaid diagram</ListItemText>
        </MenuItem>
      </Menu>
    </>
  );
}