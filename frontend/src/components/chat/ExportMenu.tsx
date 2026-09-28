// Export menu for the chat session (Stage 10: export to working
// artifacts).
//
// Renders an icon button in the chat header; clicking it opens a Menu
// with six export options. Each option produces a working artifact
// either from the current chat history or from the last parsed plan:
//
//   - Session as Markdown  : full transcript, plans rendered as Markdown
//   - Session as JSON      : raw UIMessage[] (round-trippable)
//   - Last plan as README.md
//   - Last plan as schema.sql
//   - Last plan as openapi.yaml
//   - Last plan as Mermaid diagram (architecture.mmd)
//
// The menu is disabled while a response is streaming, so partial
// content is never exported. Plan-specific options are disabled when no
// successfully parsed plan exists in the session.

import { useState } from 'react';
import type { MouseEvent } from 'react';
import {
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
}

export default function ExportMenu({ messages, disabled }: ExportMenuProps) {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const open = Boolean(anchorEl);

  const handleOpen = (event: MouseEvent<HTMLButtonElement>): void => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = (): void => {
    setAnchorEl(null);
  };

  const hasMessages = messages.length > 0;
  const lastPlan = findLastPlan(messages);
  const hasPlan = lastPlan !== null;

  // Closes the menu, then hands the content over to saveTextFile. Errors
  // are logged but never surfaced through the chat's ErrorSnackbar,
  // because a failed export is not a chat failure.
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

  return (
    <>
      <Tooltip title="Export">
        <span>
          <IconButton
            size="small"
            onClick={handleOpen}
            aria-label="Export session"
            aria-haspopup="true"
            aria-expanded={open ? 'true' : undefined}
            disabled={disabled || !hasMessages}
          >
            <DownloadOutlinedIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={handleClose}
      >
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