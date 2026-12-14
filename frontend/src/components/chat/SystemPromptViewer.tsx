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
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import type { SelectChangeEvent } from '@mui/material';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import {
  DEFAULT_TEMPLATE_ID,
  PROMPT_TEMPLATES,
  getTemplateById,
} from '../../constants/promptTemplates';
import { useLanguage } from '../../context/LanguageContext';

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
  const { t } = useLanguage();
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
      sx={{
        '& .MuiDialog-paper': {
          display: 'flex',
          flexDirection: 'column',
          height: 'min(640px, calc(100dvh - 64px))',
          maxHeight: 'calc(100dvh - 64px)',
          minHeight: 0,
          boxSizing: 'border-box',
          overflow: 'hidden',
        },
      }}
    >
      <DialogTitle
        id="system-prompt-dialog-title"
        sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexShrink: 0 }}
      >
        {t('systemPrompt.title')}
        <Tooltip
          title={
            t('systemPrompt.information')
          }
          placement="right"
          arrow
        >
          <IconButton
            size="small"
            color="info"
            aria-label={t('systemPrompt.informationAria')}
          >
            <InfoOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </DialogTitle>
      <DialogContent
        dividers
        sx={{
          display: 'flex',
          flex: '1 1 0',
          flexDirection: 'column',
          gap: 2,
          minHeight: 0,
          boxSizing: 'border-box',
          overflow: 'hidden',
          pt: 2,
          pb: 2,
        }}
      >
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={3}
          sx={{
            flexShrink: 0,
            alignItems: { xs: 'stretch', sm: 'center' },
          }}
        >
          <FormControl
            size="small"
            sx={{
              width: { xs: '100%', sm: '28%' },
              minWidth: { sm: 220 },
              flexShrink: 0,
            }}
          >
            <InputLabel id="prompt-template-select-label">{t('systemPrompt.template')}</InputLabel>
            <Select
              labelId="prompt-template-select-label"
              id="prompt-template-select"
              value={draftTemplateId}
              label={t('systemPrompt.template')}
              onChange={handleTemplateChange}
            >
              {PROMPT_TEMPLATES.map((template) => (
                <MenuItem key={template.id} value={template.id}>
                  {t(`systemPrompt.templates.${template.id}.label`)}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ flex: 1, textAlign: 'left' }}
          >
            {t(`systemPrompt.templates.${draftTemplateId}.description`)}
          </Typography>
        </Stack>

        <TextField
          value={draftPrompt}
          onChange={(event) => setDraftPrompt(event.target.value)}
          multiline
          minRows={10}
          maxRows={18}
          fullWidth
          sx={{
            display: 'flex',
            flex: '1 1 0',
            flexDirection: 'column',
            height: '100%',
            minHeight: 0,
            boxSizing: 'border-box',
            overflow: 'hidden',
            '& .MuiInputBase-root': {
              alignItems: 'stretch',
              flex: '1 1 0',
              minHeight: 0,
              height: '100%',
              boxSizing: 'border-box',
              overflow: 'hidden',
            },
            '& .MuiInputBase-inputMultiline': {
              boxSizing: 'border-box',
              flex: '1 1 auto',
              height: '100% !important',
              minHeight: '0 !important',
              maxHeight: '100%',
              overflowX: 'hidden !important',
              overflowY: 'auto !important',
            },
            '& .MuiFormHelperText-root': {
              flex: '0 0 auto',
            },
          }}
          slotProps={{
            htmlInput: { 'aria-label': t('systemPrompt.title') },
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
              ? t('systemPrompt.emptyError')
              : t('systemPrompt.helperText')
          }
        />
      </DialogContent>
      <DialogActions
        sx={{
          justifyContent: 'space-between',
          px: 3,
          py: 1.5,
          flexShrink: 0,
          flexWrap: 'wrap',
          gap: 1,
        }}
      >
        <Button
          onClick={handleReset}
          startIcon={<RestartAltIcon />}
          color="inherit"
        >
          {t('systemPrompt.resetToDefault')}
        </Button>
        <Stack direction="row" spacing={1}>
          <Button onClick={handleClose}>{t('common.cancel')}</Button>
          <Button
            onClick={handleApply}
            variant="contained"
            disabled={isPromptEmpty}
          >
            {t('common.apply')}
          </Button>
        </Stack>
      </DialogActions>
    </Dialog>
  );
}

export default SystemPromptViewer;
