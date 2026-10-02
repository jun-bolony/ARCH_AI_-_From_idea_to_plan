// HTTP client for the backend API.
// In development requests go through the Vite proxy (/api -> http://localhost:3000).
// In production the base URL is taken from VITE_API_URL.

import type { ChatApiMessage, ChatRequest, TokenUsage } from '../types/chat';

const RAW_BASE_URL: string = import.meta.env.VITE_API_URL || '';
const BASE_URL: string = RAW_BASE_URL.replace(/\/+$/, '');

export interface StreamChatOptions {
  messages: ChatApiMessage[];
  model?: string;
  onChunk: (content: string) => void;
  // Stage 9: optional callback invoked once, when the final usage chunk
  // arrives from the backend. Providers that do not report usage simply
  // never call it, and the caller's metrics object stays empty.
  onUsage?: (usage: TokenUsage) => void;
  onDone?: () => void;
  onError?: (message: string) => void;
  signal?: AbortSignal;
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

// Sends messages to POST /api/chat and consumes the SSE stream.
// Each SSE line looks like: data: {"content":"..."}\n\n
// A single usage line may arrive before termination:
//   data: {"usage":{"promptTokens":N,"completionTokens":M,"totalTokens":K}}\n\n
// Stream termination marker: data: [DONE]\n\n
export async function streamChat(options: StreamChatOptions): Promise<void> {
  const { messages, model, onChunk, onUsage, onDone, onError, signal } = options;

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
    const message = err instanceof Error ? err.message : 'Network error';
    onError?.(message);
    throw err;
  }

  if (!response.ok) {
    // v0.12.3: rate limiters respond with 429 and may set a Retry-After
    // header (both express-rate-limit and our minInterval middleware do).
    // Surface a concrete cooldown window instead of a generic message so
    // the user understands what is happening and when to retry.
    if (response.status === 429) {
      const retryAfter = response.headers.get('Retry-After');
      const message = retryAfter
        ? `Too many requests. Retry in ${retryAfter}s.`
        : 'Too many requests. Please slow down.';
      onError?.(message);
      throw new Error(message);
    }

    let message = `Request failed with status ${response.status}`;
    try {
      const data = (await response.json()) as { message?: string };
      if (data && typeof data.message === 'string' && data.message.length > 0) {
        message = data.message;
      }
    } catch {
      // Response body is not JSON; keep the default message.
    }
    onError?.(message);
    throw new Error(message);
  }

  if (!response.body) {
    const message = 'Response body is empty';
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
            usage?: unknown;
          };

          if (typeof parsed.error === 'string' && parsed.error.length > 0) {
            onError?.(parsed.error);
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
    throw err;
  } finally {
    reader.releaseLock();
  }

  if (!completed && !aborted) {
    onDone?.();
  }
}