// frontend/src/components/chat/ImportMenu.tsx
//
// Import menu for session backups produced by ExportMenu. Rendered as
// a compact IconButton next to the export trigger in the ChatPage
// header.
//
// Two import entries are offered:
//   - Import session (.json)  -> lossless restore via parseSessionJson
//   - Import session (.md)    -> lossy, context-only restore via
//                                parseSessionMarkdown
//
// The component is presentational: it owns only the menu open state and
// the native file picker call. All parsing lives in utils/importFormats.ts
// and all file reading lives in utils/fileImport.ts.
//
// Error handling:
//   - Cancelling the native picker resolves openTextFile to null and is
//     a silent no-op.
//   - Read failures and parse failures are forwarded to the caller via
//     onImportError so ChatPage can surface them in the ErrorSnackbar.
//     Unlike export errors (which are logged and silenced), import
//     failures must be visible to the user: the file they chose was not
//     loaded.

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
import DataObjectOutlinedIcon from '@mui/icons-material/DataObjectOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import FileUploadOutlinedIcon from '@mui/icons-material/FileUploadOutlined';
import { openTextFile } from '../../utils/fileImport';
import {
  parseSessionJson,
  parseSessionMarkdown,
} from '../../utils/importFormats';
import type { ImportResult } from '../../utils/importFormats';

interface ImportMenuProps {
  disabled?: boolean;
  onImport: (result: ImportResult) => void;
  onImportError: (message: string) => void;
}

export default function ImportMenu({
  disabled,
  onImport,
  onImportError,
}: ImportMenuProps) {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const open = Boolean(anchorEl);

  const handleOpen = (event: MouseEvent<HTMLElement>): void => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = (): void => {
    setAnchorEl(null);
  };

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
        onImportError('Failed to parse the selected JSON session file.');
        return;
      }
      onImport(result);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[Import Error]', err);
      onImportError('Failed to read the selected file.');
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
        onImportError('Failed to parse the selected Markdown session file.');
        return;
      }
      onImport(result);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[Import Error]', err);
      onImportError('Failed to read the selected file.');
    }
  };

  return (
    <>
      <Tooltip title="Import session">
        <span>
          <IconButton
            size="small"
            onClick={handleOpen}
            aria-label="Import session"
            aria-haspopup="true"
            aria-expanded={open ? 'true' : undefined}
            disabled={disabled}
          >
            <FileUploadOutlinedIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
      <Menu anchorEl={anchorEl} open={open} onClose={handleClose}>
        <MenuItem onClick={handleImportJson}>
          <ListItemIcon>
            <DataObjectOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Import session (.json)</ListItemText>
        </MenuItem>
        <MenuItem onClick={handleImportMarkdown}>
          <ListItemIcon>
            <DescriptionOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Import session (.md)</ListItemText>
        </MenuItem>
      </Menu>
    </>
  );
}