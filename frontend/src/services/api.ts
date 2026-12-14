// HTTP client for the backend API.
// In development requests go through the Vite proxy (/api -> http://localhost:3000).
// In production the base URL is taken from VITE_API_URL.

import type { ChatApiMessage, ChatRequest, TokenUsage } from '../types/chat';
import { formatErrorMessage } from '../utils/errorMessages';
import type { TranslateFunction } from '../context/LanguageContext';

const RAW_BASE_URL: string = import.meta.env.VITE_API_URL || '';
const BASE_URL: string = RAW_BASE_URL.replace(/\/+$/, '');

// v0.13.0: quota payload emitted by the backend immediately before the
// [DONE] marker of a successful stream. `remaining` is the per-IP
// remaining count for `model` AFTER this request was consumed.
export interface QuotaPayload {
  model: string;
  remaining: number;
  resetAt: number;
}

export interface StreamChatOptions {
  messages: ChatApiMessage[];
  model?: string;
  onChunk: (content: string) => void;
  // Stage 9: optional callback invoked once, when the final usage chunk
  // arrives from the backend. Providers that do not report usage simply
  // never call it, and the caller's metrics object stays empty.
  onUsage?: (usage: TokenUsage) => void;
  // v0.13.0: optional callback invoked once, when the final quota chunk
  // arrives from the backend. Older backends do not emit this field,
  // and the callback simply never fires.
  onQuota?: (quota: QuotaPayload) => void;
  onDone?: () => void;
  onError?: (message: string) => void;
  signal?: AbortSignal;
  t?: TranslateFunction;
}

// Returns true when the given error is the expected side effect of an
// intentional AbortController.abort() call. Such errors must not be
// surfaced to the user as streaming failures.
function isAbortError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === 'AbortError' || error.message === 'Request aborted')
  );
}

// Validates an unknown value parsed from the SSE stream as a TokenUsage
// payload. Returns the typed object when all three counters are present
// and numeric, and null otherwise.
function parseUsagePayload(value: unknown): TokenUsage | null {
  if (!value || typeof value !== 'object') {
    return null;
  }
  const raw = value as {
    promptTokens?: unknown;
    completionTokens?: unknown;
    totalTokens?: unknown;
  };
  if (
    typeof raw.promptTokens !== 'number' ||
    typeof raw.completionTokens !== 'number' ||
    typeof raw.totalTokens !== 'number'
  ) {
    return null;
  }
  return {
    promptTokens: raw.promptTokens,
    completionTokens: raw.completionTokens,
    totalTokens: raw.totalTokens,
  };
}

// v0.13.0: validates an unknown value parsed from the SSE stream as a
// QuotaPayload. Returns null for any malformed payload so a bad chunk
// never breaks the stream.
function parseQuotaPayload(value: unknown): QuotaPayload | null {
  if (!value || typeof value !== 'object') {
    return null;
  }
  const raw = value as {
    model?: unknown;
    remaining?: unknown;
    resetAt?: unknown;
  };
  if (
    typeof raw.model !== 'string' ||
    typeof raw.remaining !== 'number' ||
    typeof raw.resetAt !== 'number'
  ) {
    return null;
  }
  return {
    model: raw.model,
    remaining: raw.remaining,
    resetAt: raw.resetAt,
  };
}

// Reads the Retry-After header value (delay-seconds form) into a number.
// Returns undefined when the header is missing, empty, or non-numeric.
function parseRetryAfterHeader(value: string | null): number | undefined {
  if (!value) {
    return undefined;
  }
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return seconds;
  }
  return undefined;
}

// Maps a raw HTTP status from our own backend (rate limiter, body-parser,
// or the generic error handler) to the same code taxonomy used by the SSE
// error payload, so both paths can flow through formatErrorMessage().
function mapHttpStatusToCode(status: number): string {
  switch (status) {
    case 400:
    case 413:
      return 'BAD_REQUEST';
    case 429:
      return 'RATE_LIMITED';
    default:
      return 'UNKNOWN';
  }
}

// Sends messages to POST /api/chat and consumes the SSE stream.
// Each SSE line looks like: data: {"content":"..."}\n\n
// A single usage line may arrive before termination:
//   data: {"usage":{"promptTokens":N,"completionTokens":M,"totalTokens":K}}\n\n
// v0.13.0: a single quota line may also arrive before termination:
//   data: {"quota":{"model":"...","remaining":N,"resetAt":K}}\n\n
// An error line may arrive at any time and now carries a stable code:
//   data: {"error":"...","code":"RATE_LIMITED","retryAfterSec":N}\n\n
// Stream termination marker: data: [DONE]\n\n
export async function streamChat(options: StreamChatOptions): Promise<void> {
  const { messages, model, onChunk, onUsage, onQuota, onDone, onError, signal, t } =
    options;
  const translate: TranslateFunction = t ?? ((key) => key);

  // The caller already aborted before we even started; do nothing.
  if (signal?.aborted) {
    return;
  }

  const body: ChatRequest = { messages };
  if (model) {
    body.model = model;
  }

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (isAbortError(err)) {
      return;
    }
    const rawMessage = err instanceof Error ? err.message : translate('errors.network');
    const message = formatErrorMessage({
      code: 'NETWORK_ERROR',
      rawMessage,
    }, translate);
    console.error(`[Chat] NETWORK_ERROR: ${rawMessage}`);
    onError?.(message);
    throw new Error(message, { cause: err });
  }

  if (!response.ok) {
    // Non-OK responses come from our own middleware chain (rate limiter,
    // body-parser, generic error handler). They carry a machine-readable
    // "code" field whenever the backend is on a recent build; older
    // builds simply omit it and the HTTP status is used instead.
    const retryAfterSec = parseRetryAfterHeader(
      response.headers.get('Retry-After')
    );
    let code = mapHttpStatusToCode(response.status);
    let rawMessage = `Request failed with status ${response.status}`;

    try {
      const data = (await response.json()) as {
        message?: string;
        code?: string;
      };
      if (data && typeof data.message === 'string' && data.message.length > 0) {
        rawMessage = data.message;
      }
      if (data && typeof data.code === 'string' && data.code.length > 0) {
        code = data.code;
      }
    } catch {
      // Response body is not JSON; keep the defaults.
    }

    const message = formatErrorMessage({ code, rawMessage, retryAfterSec }, translate);
    console.error(`[Chat] ${code}: ${rawMessage}`);
    onError?.(message);
    throw new Error(message);
  }

  if (!response.body) {
    const message = translate('errors.emptyResponseBody');
    onError?.(message);
    throw new Error(message);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let completed = false;
  let aborted = false;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }

      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) {
          continue;
        }

        const payload = line.slice(5).trim();
        if (!payload) {
          continue;
        }

        if (payload === '[DONE]') {
          completed = true;
          onDone?.();
          return;
        }

        try {
          const parsed = JSON.parse(payload) as {
            content?: string;
            error?: string;
            code?: string;
            retryAfterSec?: number;
            usage?: unknown;
            quota?: unknown;
          };

          if (typeof parsed.error === 'string' && parsed.error.length > 0) {
            // The backend now sends a machine-readable code alongside
            // the raw upstream message. When the code is missing (older
            // backend), fall back to UNKNOWN and surface the raw text.
            const code =
              typeof parsed.code === 'string' ? parsed.code : 'UNKNOWN';
            const retryAfterSec =
              typeof parsed.retryAfterSec === 'number'
                ? parsed.retryAfterSec
                : undefined;
            const message = formatErrorMessage({
              code,
              rawMessage: parsed.error,
              retryAfterSec,
            }, translate);
            console.error(`[Chat] ${code}: ${parsed.error}`);
            onError?.(message);
            return;
          }

          if (typeof parsed.content === 'string') {
            onChunk(parsed.content);
            continue;
          }

          // Stage 9: usage payload is emitted at most once per stream,
          // immediately before the [DONE] marker.
          if (parsed.usage !== undefined) {
            const usage = parseUsagePayload(parsed.usage);
            if (usage) {
              onUsage?.(usage);
            }
          }

          // v0.13.0: quota payload is emitted at most once per stream,
          // immediately before the [DONE] marker (and after usage, when
          // both are present).
          if (parsed.quota !== undefined) {
            const quota = parseQuotaPayload(parsed.quota);
            if (quota) {
              onQuota?.(quota);
            }
          }
        } catch {
          // Skip malformed SSE payloads without breaking the stream.
        }
      }
    }
  } catch (err) {
    if (isAbortError(err)) {
      aborted = true;
      return;
    }
    const message = translate('errors.network');
    onError?.(message);
    throw new Error(message, { cause: err });
  } finally {
    reader.releaseLock();
  }

  if (!completed && !aborted) {
    onDone?.();
  }
}