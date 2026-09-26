// HTTP client for the backend API.
// In development requests go through the Vite proxy (/api -> http://localhost:3000).
// In production the base URL is taken from VITE_API_URL.

import type { ChatApiMessage, ChatRequest } from '../types/chat';

const RAW_BASE_URL: string = import.meta.env.VITE_API_URL || '';
const BASE_URL: string = RAW_BASE_URL.replace(/\/+$/, '');

export interface StreamChatOptions {
  messages: ChatApiMessage[];
  model?: string;
  onChunk: (content: string) => void;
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

// Sends messages to POST /api/chat and consumes the SSE stream.
// Each SSE line looks like: data: {"content":"..."}\n\n
// Stream termination marker: data: [DONE]\n\n
export async function streamChat(options: StreamChatOptions): Promise<void> {
  const { messages, model, onChunk, onDone, onError, signal } = options;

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
          };

          if (typeof parsed.error === 'string' && parsed.error.length > 0) {
            onError?.(parsed.error);
            return;
          }

          if (typeof parsed.content === 'string') {
            onChunk(parsed.content);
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