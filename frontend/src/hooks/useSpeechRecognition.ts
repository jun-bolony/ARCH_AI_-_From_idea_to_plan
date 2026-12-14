// frontend/src/hooks/useSpeechRecognition.ts
//
// Voice dictation built on the browser-native Web Speech API.
//
// The hook declares minimal local typings instead of pulling in
// @types/dom-speech-recognition. This mirrors the pattern already
// used by utils/fileExport.ts for the File System Access API and keeps
// the project's zero-extra-dependency policy intact.
//
// Supported engines:
//   - Chromium (Chrome / Edge / Opera): audio is sent to Google's
//     speech service for transcription.
//   - Safari: audio is sent to Apple's speech service.
//   - Firefox: the Web Speech API is not implemented; isSupported is
//     false and the host component is expected to hide / disable the
//     microphone control.
//
// Privacy note: audio never touches this project's backend, but it
// does leave the browser and reach the browser vendor's speech
// service. The host component is responsible for surfacing this to the
// user (see the microphone Tooltip in ChatInput).
//
// Behavioral notes:
//   - The recognition instance is created lazily on the first start()
//     call and then reused for the lifetime of the component.
//   - continuous + interimResults are both enabled, so the user can
//     dictate a long idea without pauses and see text appear live.
//   - The recognition language defaults to navigator.language. The host
//     component passes the selected application language when available.
//   - On unmount the instance is aborted so the microphone indicator
//     does not linger after the page is left.
//
// Errors:
//   - 'not-allowed' / 'service-not-allowed' -> surfaced as
//     "Microphone access was denied.".
//   - 'network' -> surfaced as "Speech recognition network error.".
//   - 'no-speech' -> swallowed (this is a normal idle timeout).
//   - 'aborted' -> swallowed (normal teardown).
//   - anything else -> surfaced with a localised generic error message.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { TranslateFunction } from '../context/LanguageContext';

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResult {
  readonly length: number;
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionResultList {
  readonly length: number;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string;
  message: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

interface SpeechWindow extends Window {
  SpeechRecognition?: SpeechRecognitionCtor;
  webkitSpeechRecognition?: SpeechRecognitionCtor;
}

export interface UseSpeechRecognitionOptions {
  // BCP-47 tag. Defaults to navigator.language.
  lang?: string;
  // Called for every recognized chunk. isFinal === true means the
  // chunk has been committed and should be appended to the value;
  // false means the chunk is the current live interim text and should
  // replace the previous interim value.
  onResult?: (text: string, isFinal: boolean) => void;
  // Called when the recognition engine surfaces a user-facing error.
  onError?: (message: string) => void;
  t: TranslateFunction;
}

export interface UseSpeechRecognitionResult {
  isSupported: boolean;
  isListening: boolean;
  start: () => void;
  stop: () => void;
  toggle: () => void;
}

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const w = window as SpeechWindow;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function useSpeechRecognition(
  options: UseSpeechRecognitionOptions,
): UseSpeechRecognitionResult {
  const { lang, onResult, onError, t } = options;

  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  // Latest callbacks are stored in refs so that the recognition
  // instance, which lives for the whole component lifetime, always
  // calls into the most recent handler without being recreated.
  const onResultRef = useRef(onResult);
  const onErrorRef = useRef(onError);
  const tRef = useRef(t);

  useEffect(() => {
    onResultRef.current = onResult;
  }, [onResult]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    tRef.current = t;
  }, [t]);

  const isSupported = getSpeechRecognitionCtor() !== null;

  const start = useCallback((): void => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      return;
    }

    let recognition = recognitionRef.current;
    if (!recognition) {
      recognition = new Ctor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event) => {
        let finalText = '';
        let interimText = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const transcript = result[0]?.transcript ?? '';
          if (!transcript) {
            continue;
          }
          if (result.isFinal) {
            finalText += transcript;
          } else {
            interimText += transcript;
          }
        }
        if (finalText) {
          onResultRef.current?.(finalText, true);
        }
        if (interimText) {
          onResultRef.current?.(interimText, false);
        }
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'no-speech' || event.error === 'aborted') {
          return;
        }
        if (
          event.error === 'not-allowed' ||
          event.error === 'service-not-allowed'
        ) {
          onErrorRef.current?.(tRef.current('errors.microphoneDenied'));
          return;
        }
        if (event.error === 'network') {
          onErrorRef.current?.(tRef.current('errors.speechNetwork'));
          return;
        }
        onErrorRef.current?.(tRef.current('errors.speechError', { error: event.error }));
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }

    recognition.lang = lang ?? navigator.language ?? 'en-US';

    try {
      recognition.start();
      setIsListening(true);
    } catch {
      // start() throws when called on an instance that is already
      // running; this is a benign race (for example, a fast double
      // click) and can be safely ignored.
    }
  }, [lang]);

  const stop = useCallback((): void => {
    const recognition = recognitionRef.current;
    if (!recognition) {
      return;
    }
    try {
      recognition.stop();
    } catch {
      // stop() can throw if the instance has already ended; ignore.
    }
    setIsListening(false);
  }, []);

  const toggle = useCallback((): void => {
    if (isListening) {
      stop();
    } else {
      start();
    }
  }, [isListening, start, stop]);

  // Tear down the recognition instance on unmount so the microphone
  // indicator does not linger after the page is left.
  useEffect(() => {
    return () => {
      const recognition = recognitionRef.current;
      if (recognition) {
        try {
          recognition.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  return { isSupported, isListening, start, stop, toggle };
}