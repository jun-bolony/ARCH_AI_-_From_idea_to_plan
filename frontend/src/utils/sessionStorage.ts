// Session-scoped persistence for the chat history.
//
// The history lives only inside this browser tab and is cleared by the
// browser when the tab is closed. Nothing is ever sent to the server for
// storage, which is an intentional architectural property of the project
// (Zero Server Storage).
//
// All storage access is wrapped in try/catch because sessionStorage may be
// unavailable (private mode, disabled storage, quota exceeded). Persistence
// is a convenience feature, so failures are silently ignored.
//
// isUIMessage is exported because utils/importFormats.ts reuses it as the
// canonical validator for session files loaded from disk. Keeping the
// validator in one place guarantees that the JSON import path and the
// sessionStorage restore path accept exactly the same shape.

import type { UIMessage } from '../types/chat';

const STORAGE_KEY = 'ai-chat-history';

// Validates that a value loaded from sessionStorage (or from a JSON
// session backup) has the shape of a UIMessage. Corrupted or
// partially-written entries are discarded.
export function isUIMessage(value: unknown): value is UIMessage {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  const hasValidRole =
    candidate.role === 'user' || candidate.role === 'assistant';

  const hasValidOptionalFields =
    (candidate.isStreaming === undefined ||
      typeof candidate.isStreaming === 'boolean') &&
    (candidate.keyIdeas === undefined || Array.isArray(candidate.keyIdeas));

  return (
    typeof candidate.id === 'string' &&
    candidate.id.length > 0 &&
    hasValidRole &&
    typeof candidate.content === 'string' &&
    typeof candidate.timestamp === 'number' &&
    hasValidOptionalFields
  );
}

// Persists the chat history to sessionStorage.
// Messages that are still streaming are excluded, so an incomplete assistant
// placeholder is never restored as a final message.
export function saveHistory(messages: UIMessage[]): void {
  try {
    const persistable = messages.filter((message) => !message.isStreaming);
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(persistable));
  } catch {
    // Storage unavailable or quota exceeded; ignore.
  }
}

// Loads the chat history from sessionStorage.
// Returns an empty array when the storage is empty, unavailable, or the
// persisted payload cannot be parsed or validated.
export function loadHistory(): UIMessage[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter(isUIMessage);
  } catch {
    return [];
  }
}

// Removes the chat history from sessionStorage.
export function clearHistory(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}