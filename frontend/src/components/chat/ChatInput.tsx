// Textarea with Enter-to-send and Shift+Enter-for-newline behavior.
import { useState } from 'react';
import type { ChangeEvent, KeyboardEvent } from 'react';
import { Box, IconButton, TextField } from '@mui/material';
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
      <IconButton
        color="primary"
        onClick={handleSend}
        disabled={!canSend}
        aria-label="Send message"
        sx={{ mb: 0.5 }}
      >
        <SendIcon />
      </IconButton>
    </Box>
  );
}

export default ChatInput;