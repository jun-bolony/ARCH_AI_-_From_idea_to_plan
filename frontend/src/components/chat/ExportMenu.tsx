// Export menu for the chat session (Stage 10: export to working
// artifacts; extended with a selection-mode variant; extended again
// with session import; extended with a success callback).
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
// Import (only in variant="icon"):
//   Two import entries are appended below a Divider:
//     - Import session (.json)  -> lossless backup restore
//     - Import session (.md)    -> lossy, context-only restore
//   The import section is intentionally hidden in variant="button"
//   (selection mode), because import is not meaningful in that context.
//
// The menu trigger is disabled while a response is streaming or when the
// messages array is empty. Plan-specific options are disabled when no
// successfully parsed plan exists inside the provided messages array.
//
// After a successful export the optional onAfterExport callback is
// invoked, which ChatPage uses to leave selection mode. It is called
// synchronously (as before), so the UI leaves selection mode as soon as
// the user picks an export option - it does not wait for the native
// save dialog.
//
// After the file has actually been saved, the optional onExported
// callback is invoked with the name of the file that was written. This
// is the user-chosen name in the File System Access path and the
// proposed name in the Blob fallback path. It is NOT invoked when the
// user cancels the picker (saveTextFile resolves to null in that case).
// ChatPage uses this to display a success snackbar.
//
// Import errors are surfaced through the optional onImportError
// callback, which ChatPage forwards to the existing ErrorSnackbar.
// Unlike export errors (which are logged and silenced), an import
// error is a user-visible failure: the user must know that the file
// they chose was not loaded.

import { useState } from 'react';
import type { MouseEvent } from 'react';
import {
  Button,
  Divider,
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
import FileUploadOutlinedIcon from '@mui/icons-material/FileUploadOutlined';
import StorageOutlinedIcon from '@mui/icons-material/StorageOutlined';
import { saveTextFile } from '../../utils/fileExport';
import { openTextFile } from '../../utils/fileImport';
import {
  findLastPlan,
  planToMermaid,
  planToOpenApi,
  planToReadme,
  planToSql,
  sessionToJson,
  sessionToMarkdown,
} from '../../utils/exportFormats';
import {
  parseSessionJson,
  parseSessionMarkdown,
} from '../../utils/importFormats';
import type { ImportResult } from '../../utils/importFormats';
import type { UIMessage } from '../../types/chat';

interface ExportMenuProps {
  messages: UIMessage[];
  disabled?: boolean;
  onAfterExport?: () => void;
  variant?: 'icon' | 'button';
  // Success notification callback. Invoked with the name of the file
  // that was actually saved. Not invoked when the user cancels the
  // native save dialog.
  onExported?: (filename: string) => void;
  // Import callback. Only invoked with a successfully parsed session.
  // ChatPage uses it to either apply the import immediately (when the
  // current session is empty) or stage it behind a confirmation
  // dialog (when the current session has messages).
  onImport?: (result: ImportResult) => void;
  // Import error callback. Invoked when the selected file cannot be
  // read or cannot be parsed. ChatPage forwards it to setErrorMessage
  // so the failure is visible to the user.
  onImportError?: (message: string) => void;
}

export default function ExportMenu({
  messages,
  disabled,
  onAfterExport,
  variant = 'icon',
  onExported,
  onImport,
  onImportError,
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
  // notifies the caller.
  //
  // onAfterExport is invoked synchronously, exactly as before: the user
  // already committed to an export when they picked the menu item, so
  // leaving selection mode should not wait for the native save dialog.
  //
  // onExported is invoked from the resolved promise, and only when the
  // save actually succeeded (saveTextFile resolves to null on cancel).
  // Errors are logged but never surfaced through the chat's
  // ErrorSnackbar, because a failed export is not a chat failure.
  const triggerExport = (
    filename: string,
    content: string,
    mimeType: string,
  ): void => {
    handleClose();
    void saveTextFile(filename, content, mimeType)
      .then((savedName) => {
        if (savedName) {
          onExported?.(savedName);
        }
      })
      .catch((err) => {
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

  // Import handlers. They always close the menu first, then drive the
  // native picker. Cancellation is a silent no-op (openTextFile
  // resolves to null). Parse failures are forwarded through
  // onImportError so the user sees a snackbar.
  const handleImportJson = async (): Promise<void> => {
    handleClose();
    try {
      const picked = await openTextFile('.json,application/json', [
        {
          description: 'JSON session backup',
          accept: { 'application/json': ['.json'] },
        },
      ]);
      if (!picked) {
        return;
      }
      const result = parseSessionJson(picked.text);
      if (!result) {
        onImportError?.('Failed to parse the selected JSON session file.');
        return;
      }
      onImport?.(result);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[Import Error]', err);
      onImportError?.('Failed to read the selected file.');
    }
  };

  const handleImportMarkdown = async (): Promise<void> => {
    handleClose();
    try {
      const picked = await openTextFile('.md,text/markdown', [
        {
          description: 'Markdown session export',
          accept: { 'text/markdown': ['.md'] },
        },
      ]);
      if (!picked) {
        return;
      }
      const result = parseSessionMarkdown(picked.text);
      if (!result) {
        onImportError?.('Failed to parse the selected Markdown session file.');
        return;
      }
      onImport?.(result);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[Import Error]', err);
      onImportError?.('Failed to read the selected file.');
    }
  };

  const triggerDisabled = disabled || !hasMessages;

  const showImportSection = variant === 'icon' && Boolean(onImport);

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
        {showImportSection ? (
          <Divider component="li" />
        ) : null}
        {showImportSection ? (
          <MenuItem onClick={handleImportJson}>
            <ListItemIcon>
              <FileUploadOutlinedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Import session (.json)</ListItemText>
          </MenuItem>
        ) : null}
        {showImportSection ? (
          <MenuItem onClick={handleImportMarkdown}>
            <ListItemIcon>
              <FileUploadOutlinedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Import session (.md)</ListItemText>
          </MenuItem>
        ) : null}
      </Menu>
    </>
  );
}