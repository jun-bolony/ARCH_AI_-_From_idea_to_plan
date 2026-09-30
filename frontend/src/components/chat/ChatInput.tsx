// Textarea with Enter-to-send and Shift+Enter-for-newline behavior.
//
// Stage 13 (Final polish and adaptivity):
//   - The send control now adapts to the viewport. On xs screens it is a
//     compact icon-only IconButton (thumb-friendly, saves horizontal
//     space next to the textarea). On sm+ screens it is a full Button
//     with the "Send" label so the primary action is unambiguous on
//     desktop. Both variants share the same handler and disabled state.
import { useState } from 'react';
import type { ChangeEvent, KeyboardEvent } from 'react';
import { Box, Button, IconButton, TextField } from '@mui/material';
import SendIcon from '@mui/icons-material/Send';

interface ChatInputProps {
  onSend: (text: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

function ChatInput({
  onSend,
  disabled = false,
  placeholder = 'Describe your project idea...',
}: ChatInputProps) {
  const [value, setValue] = useState('');

  const handleSend = (): void => {
    const trimmed = value.trim();
    if (!trimmed || disabled) {
      return;
    }
    onSend(trimmed);
    setValue('');
  };

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>): void => {
    setValue(event.target.value);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSend();
    }
  };

  const canSend = !disabled && value.trim().length > 0;

  return (
    <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 1 }}>
      <TextField
        fullWidth
        multiline
        minRows={1}
        maxRows={6}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        placeholder={placeholder}
        variant="outlined"
      />
      {/* Mobile (xs): compact icon-only send control. */}
      <IconButton
        color="primary"
        onClick={handleSend}
        disabled={!canSend}
        aria-label="Send message"
        sx={{ mb: 0.5, display: { xs: 'inline-flex', sm: 'none' } }}
      >
        <SendIcon />
      </IconButton>
      {/* Desktop (sm+): labelled send button. */}
      <Button
        variant="contained"
        color="primary"
        onClick={handleSend}
        disabled={!canSend}
        startIcon={<SendIcon />}
        sx={{
          mb: 0.5,
          display: { xs: 'none', sm: 'inline-flex' },
          whiteSpace: 'nowrap',
        }}
      >
        Send
      </Button>
    </Box>
  );
}

export default ChatInput;