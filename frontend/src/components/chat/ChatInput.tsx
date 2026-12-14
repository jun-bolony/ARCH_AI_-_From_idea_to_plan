// frontend/src/components/chat/ChatInput.tsx
//
// Textarea with Enter-to-send and Shift+Enter-for-newline behavior.
//
// v0.17.5 (unified send / streaming stop):
//   - The send control is now always a single icon-only IconButton,
//     matching the microphone button's size exactly. The dual
//     (IconButton on xs / Button with "Send" label on sm+) layout was
//     removed per UX request.
//   - The streaming stop button (formerly in GlobalNavBar) now lives
//     in the same slot, replacing the send button while a response is
//     being generated. It uses the same icon (StopCircleOutlined) and
//     the error color, and it is also icon-only.
//   - Slot priority: Stop dictation -> Streaming Stop -> Mic -> Send.
//     Dictation always wins; streaming stop wins over mic/send.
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
  IconButton,
  TextField,
  Tooltip,
} from '@mui/material';
import SendIcon from '@mui/icons-material/Send';
import MicNoneOutlinedIcon from '@mui/icons-material/MicNoneOutlined';
import StopCircleOutlinedIcon from '@mui/icons-material/StopCircleOutlined';
import { useSpeechRecognition } from '../../hooks/useSpeechRecognition';
import { useLanguage } from '../../context/LanguageContext';

interface ChatInputProps {
  onSend: (text: string) => void;
  // Called when the user presses the streaming stop control. The
  // host is responsible for aborting the in-flight request(s); this
  // component only reports the intent.
  onStop: () => void;
  // True while at least one assistant response is being streamed.
  // Controls the slot swap (Stop replaces Send) and disables the
  // microphone path.
  isStreaming: boolean;
  disabled?: boolean;
  placeholder?: string;
  // Optional error channel. Used to surface speech recognition
  // failures (permission denied, network error) in the host's
  // ErrorSnackbar.
  onError?: (message: string) => void;
}

function ChatInput({
  onSend,
  onStop,
  isStreaming,
  disabled = false,
  placeholder,
  onError,
}: ChatInputProps) {
  const { language, t } = useLanguage();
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
    lang: language === 'ru' ? 'ru-RU' : 'en-US',
    onResult: handleSpeechResult,
    onError: handleSpeechError,
    t,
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

    if (!outgoing || disabled || isStreaming) {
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
  const canSend = !disabled && !isStreaming && hasText;

  // The right-hand action slot dispatches between four mutually
  // exclusive controls, in priority order:
  //   1. Stop dictation  - while the microphone is live.
  //   2. Streaming Stop  - while a response is being generated.
  //   3. Mic             - when the field is empty, the input is
  //                        enabled, and speech recognition is
  //                        available.
  //   4. Send            - default fallback (there is text, or speech
  //                        is unavailable, or the input is disabled).
  // All four are the same default IconButton so they line up
  // identically and share a visual weight with the TextField.
  const showStopDictation = isListening;
  const showStreamingStop = !showStopDictation && isStreaming;
  const showMic =
    !showStopDictation &&
    !showStreamingStop &&
    !hasText &&
    isSupported &&
    !disabled;
  const showSend =
    !showStopDictation && !showStreamingStop && !showMic;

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
        placeholder={placeholder ?? t('chat.inputPlaceholder')}
        variant="outlined"
      />

      {showStopDictation ? (
        <Tooltip title={t('chat.stopDictation')}>
          <span>
            <IconButton
              color="error"
              onClick={speech.stop}
              aria-label={t('chat.stopDictation')}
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

      {showStreamingStop ? (
        <Tooltip title={t('chat.stopGenerating')}>
          <span>
            <IconButton
              color="error"
              onClick={onStop}
              aria-label={t('chat.stopGeneratingResponse')}
              sx={{ mb: 0.5 }}
            >
              <StopCircleOutlinedIcon />
            </IconButton>
          </span>
        </Tooltip>
      ) : null}

      {showMic ? (
        <Tooltip title={t('chat.dictateIdea')}>
          <span>
            <IconButton
              color="primary"
              onClick={speech.start}
              aria-label={t('chat.startDictation')}
              sx={{ mb: 0.5 }}
            >
              <MicNoneOutlinedIcon />
            </IconButton>
          </span>
        </Tooltip>
      ) : null}

      {showSend ? (
        <Tooltip title={t('chat.sendMessage')}>
          <span>
            <IconButton
              color="primary"
              onClick={handleSend}
              disabled={!canSend}
              aria-label={t('chat.sendMessage')}
              sx={{ mb: 0.5 }}
            >
              <SendIcon />
            </IconButton>
          </span>
        </Tooltip>
      ) : null}
    </Box>
  );
}

export default ChatInput;