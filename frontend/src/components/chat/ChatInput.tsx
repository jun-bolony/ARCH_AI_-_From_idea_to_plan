// frontend/src/components/chat/ChatInput.tsx
//
// Textarea with Enter-to-send and Shift+Enter-for-newline behavior.
//
// Stage 13 (Final polish and adaptivity):
//   - The send control adapts to the viewport. On xs screens it is a
//     compact icon-only IconButton (thumb-friendly, saves horizontal
//     space next to the textarea). On sm+ screens it is a full Button
//     with the "Send" label so the primary action is unambiguous on
//     desktop. Both variants share the same handler and disabled state.
//
// Voice dictation:
//   - A microphone button replaces the send control while the input
//     is empty and speech recognition is available. When the user
//     starts dictating, the same slot shows a red pulsing Stop button
//     so the recognition can be ended manually. As soon as the user
//     has any text (typed or dictated), the slot switches back to the
//     regular Send control.
//   - Interim recognition results are shown live at the end of the
//     textarea; they are committed into the value when a final result
//     arrives, when recognition ends, or when the user sends the
//     message.
//   - Audio is processed by the browser's own speech service. The
//     audio never reaches this project's backend, but it does leave
//     the browser - the microphone Tooltip surfaces this to the user.
import { useCallback, useEffect, useState } from 'react';
import type { ChangeEvent, KeyboardEvent } from 'react';
import {
  Box,
  Button,
  IconButton,
  TextField,
  Tooltip,
} from '@mui/material';
import SendIcon from '@mui/icons-material/Send';
import MicNoneOutlinedIcon from '@mui/icons-material/MicNoneOutlined';
import StopCircleOutlinedIcon from '@mui/icons-material/StopCircleOutlined';
import { useSpeechRecognition } from '../../hooks/useSpeechRecognition';

interface ChatInputProps {
  onSend: (text: string) => void;
  disabled?: boolean;
  placeholder?: string;
  // Optional error channel. Used to surface speech recognition
  // failures (permission denied, network error) in the host's
  // ErrorSnackbar.
  onError?: (message: string) => void;
}

function ChatInput({
  onSend,
  disabled = false,
  placeholder = 'Describe your project idea...',
  onError,
}: ChatInputProps) {
  const [value, setValue] = useState('');
  const [interim, setInterim] = useState('');

  const handleSpeechResult = useCallback(
    (text: string, isFinal: boolean): void => {
      if (isFinal) {
        setValue((prev) => {
          const base = prev.trimEnd();
          return base ? `${base} ${text}` : text;
        });
        setInterim('');
      } else {
        setInterim(text);
      }
    },
    [],
  );

  const handleSpeechError = useCallback(
    (message: string): void => {
      setInterim('');
      onError?.(message);
    },
    [onError],
  );

  const speech = useSpeechRecognition({
    onResult: handleSpeechResult,
    onError: handleSpeechError,
  });

  const { isListening, isSupported } = speech;

  // Commit any in-flight interim text into the value when recognition
  // ends without a final result. This covers two cases:
  //   1. The user clicks Stop while the engine is still returning
  //      interim text.
  //   2. The engine times out on silence.
  // In both cases the text the user already saw must not be discarded.
  useEffect(() => {
    if (isListening || interim.length === 0) {
      return;
    }
    const pending = interim.trim();
    if (pending) {
      setValue((prev) => {
        const base = prev.trimEnd();
        return base ? `${base} ${pending}` : pending;
      });
    }
    setInterim('');
  }, [isListening, interim]);

  const handleSend = (): void => {
    const committed = value.trim();
    const pending = interim.trim();
    const outgoing = committed
      ? pending
        ? `${committed} ${pending}`
        : committed
      : pending;

    if (!outgoing || disabled) {
      return;
    }
    if (isListening) {
      speech.stop();
    }
    setInterim('');
    onSend(outgoing);
    setValue('');
  };

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>): void => {
    setValue(event.target.value);
    // Any keystroke absorbs the pending interim text into the value so
    // that the next interim result replaces it cleanly instead of
    // being appended next to it.
    if (interim) {
      setInterim('');
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSend();
    }
  };

  const displayValue = interim
    ? `${value}${value && !value.endsWith(' ') ? ' ' : ''}${interim}`
    : value;
  const hasText =
    value.trim().length > 0 || interim.trim().length > 0;
  const canSend = !disabled && hasText;

  // The right-hand action slot dispatches between three controls:
  //   1. Stop dictation  - while the microphone is live.
  //   2. Mic             - when the field is empty, the input is
  //                        enabled, and speech recognition is
  //                        available.
  //   3. Send            - otherwise (there is text, or speech is
  //                        unavailable, or the input is disabled).
  const showStop = isListening;
  const showMic = !showStop && !hasText && isSupported && !disabled;
  const showSend = !showStop && !showMic;

  return (
    <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 1 }}>
      <TextField
        fullWidth
        multiline
        minRows={1}
        maxRows={6}
        value={displayValue}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        placeholder={placeholder}
        variant="outlined"
      />

      {showStop ? (
        <Tooltip title="Stop dictation">
          <span>
            <IconButton
              color="error"
              onClick={speech.stop}
              aria-label="Stop dictation"
              sx={{
                mb: 0.5,
                animation: 'dictation-pulse 1.2s ease-in-out infinite',
                '@keyframes dictation-pulse': {
                  '0%, 100%': { opacity: 1 },
                  '50%': { opacity: 0.55 },
                },
              }}
            >
              <StopCircleOutlinedIcon />
            </IconButton>
          </span>
        </Tooltip>
      ) : null}

      {showMic ? (
        <Tooltip title="Dictate your idea. Audio is processed by your browser's speech service.">
          <span>
            <IconButton
              color="primary"
              onClick={speech.start}
              aria-label="Start dictation"
              sx={{ mb: 0.5 }}
            >
              <MicNoneOutlinedIcon />
            </IconButton>
          </span>
        </Tooltip>
      ) : null}

      {showSend ? (
        <>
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
        </>
      ) : null}
    </Box>
  );
}

export default ChatInput;