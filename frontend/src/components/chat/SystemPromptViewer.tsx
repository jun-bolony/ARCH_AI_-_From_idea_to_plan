// Modal dialog that lets the user inspect and customize the system prompt
// sent with every request (Stage 7 - Transparency and prompt customization).
//
// Features:
//   - Read the currently active system prompt.
//   - Pick one of the preset templates (universal, web, mobile, ML, pet).
//   - Edit the prompt freely before applying it.
//   - Reset back to the default universal template.
//
// The component is controlled: the parent (ChatPage) owns the open state
// and receives the applied prompt + template id through "onApply".
//
// MUI v9 notes:
//   - TextField no longer accepts legacy "inputProps" / "InputProps"; they
//     are unified into "slotProps" ("htmlInput" for the native input,
//     "input" for the styled input component).
//   - System layout props (alignItems, justifyContent, ...) are passed
//     through "sx", not directly to <Stack>.

import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import type { SelectChangeEvent } from '@mui/material';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import {
  DEFAULT_TEMPLATE_ID,
  PROMPT_TEMPLATES,
  getTemplateById,
} from '../../constants/promptTemplates';

interface SystemPromptViewerProps {
  open: boolean;
  onClose: () => void;
  prompt: string;
  templateId: string;
  onApply: (prompt: string, templateId: string) => void;
}

function SystemPromptViewer({
  open,
  onClose,
  prompt,
  templateId,
  onApply,
}: SystemPromptViewerProps) {
  const [draftPrompt, setDraftPrompt] = useState<string>(prompt);
  const [draftTemplateId, setDraftTemplateId] = useState<string>(templateId);

  // Re-sync the local draft every time the dialog is (re)opened, so the
  // user always sees the currently active prompt, not a stale edit.
  useEffect(() => {
    if (open) {
      setDraftPrompt(prompt);
      setDraftTemplateId(templateId);
    }
  }, [open, prompt, templateId]);

  const handleTemplateChange = (event: SelectChangeEvent<string>): void => {
    const nextId = event.target.value;
    setDraftTemplateId(nextId);
    // Selecting a template replaces the draft with that template's prompt.
    // Any unsaved edits are intentionally discarded.
    setDraftPrompt(getTemplateById(nextId).prompt);
  };

  const handleReset = (): void => {
    const template = getTemplateById(DEFAULT_TEMPLATE_ID);
    setDraftTemplateId(template.id);
    setDraftPrompt(template.prompt);
  };

  const handleApply = (): void => {
    const trimmed = draftPrompt.trim();
    if (trimmed.length === 0) {
      return;
    }
    onApply(trimmed, draftTemplateId);
    onClose();
  };

  const handleClose = (): void => {
    // Local edits are discarded; the next open will re-sync from props.
    onClose();
  };

  const isPromptEmpty = draftPrompt.trim().length === 0;

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      fullWidth
      maxWidth="md"
      aria-labelledby="system-prompt-dialog-title"
      aria-describedby="system-prompt-dialog-description"
    >
      <DialogTitle id="system-prompt-dialog-title">System Prompt</DialogTitle>
      <DialogContent
        dividers
        sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}
      >
        <Alert
          id="system-prompt-dialog-description"
          severity="info"
          variant="outlined"
          sx={{ py: 0.25 }}
        >
          The system prompt is sent at the beginning of every request. Pick a
          template or edit the text directly, then click Apply. Settings are
          stored only in this browser.
        </Alert>

        <FormControl size="small" fullWidth>
          <InputLabel id="prompt-template-select-label">Template</InputLabel>
          <Select
            labelId="prompt-template-select-label"
            id="prompt-template-select"
            value={draftTemplateId}
            label="Template"
            onChange={handleTemplateChange}
          >
            {PROMPT_TEMPLATES.map((template) => (
              <MenuItem key={template.id} value={template.id}>
                {template.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <Typography variant="caption" color="text.secondary">
          {getTemplateById(draftTemplateId).description}
        </Typography>

        <TextField
          value={draftPrompt}
          onChange={(event) => setDraftPrompt(event.target.value)}
          multiline
          minRows={12}
          maxRows={20}
          fullWidth
          slotProps={{
            htmlInput: { 'aria-label': 'System prompt' },
            input: {
              sx: {
                fontFamily:
                  'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
                fontSize: '0.8rem',
                lineHeight: 1.5,
              },
            },
          }}
          error={isPromptEmpty}
          helperText={
            isPromptEmpty
              ? 'The prompt cannot be empty.'
              : 'Edits take effect on your next message.'
          }
        />
      </DialogContent>
      <DialogActions
        sx={{
          justifyContent: 'space-between',
          px: 3,
          py: 1.5,
          flexWrap: 'wrap',
          gap: 1,
        }}
      >
        <Button
          onClick={handleReset}
          startIcon={<RestartAltIcon />}
          color="inherit"
        >
          Reset to default prompt
        </Button>
        <Stack direction="row" spacing={1}>
          <Button onClick={handleClose}>Cancel</Button>
          <Button
            onClick={handleApply}
            variant="contained"
            disabled={isPromptEmpty}
          >
            Apply
          </Button>
        </Stack>
      </DialogActions>
    </Dialog>
  );
}

export default SystemPromptViewer;