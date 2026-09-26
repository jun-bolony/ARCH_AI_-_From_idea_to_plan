// localStorage persistence for the system-prompt settings (Stage 7).
//
// Unlike the chat history (which is intentionally session-scoped and lives
// in sessionStorage), the selected prompt template and any user edits to
// the prompt are persisted across browser sessions. This lets a user keep
// a customized prompt while still clearing the conversation history with
// the "Clear history" action.
//
// All storage access is wrapped in try/catch: localStorage may be
// unavailable (private mode, disabled storage, quota exceeded). Failures
// are silently ignored and the application falls back to the default
// universal template.

import {
  DEFAULT_TEMPLATE_ID,
  getTemplateById,
} from '../constants/promptTemplates';

const STORAGE_KEY = 'ai-prompt-settings';

export interface PromptSettings {
  templateId: string;
  // The effective prompt currently used for requests. May differ from the
  // template's prompt if the user edited it manually.
  prompt: string;
}

// Builds the fallback settings object: the universal template, verbatim.
export function getDefaultPromptSettings(): PromptSettings {
  const template = getTemplateById(DEFAULT_TEMPLATE_ID);
  return { templateId: template.id, prompt: template.prompt };
}

// Persists the prompt settings to localStorage.
export function savePromptSettings(settings: PromptSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage unavailable or quota exceeded; ignore.
  }
}

// Loads the prompt settings from localStorage.
// Returns the default settings when nothing valid is stored.
export function loadPromptSettings(): PromptSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return getDefaultPromptSettings();
    }

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return getDefaultPromptSettings();
    }

    const candidate = parsed as Record<string, unknown>;
    if (
      typeof candidate.templateId !== 'string' ||
      typeof candidate.prompt !== 'string' ||
      candidate.prompt.trim().length === 0
    ) {
      return getDefaultPromptSettings();
    }

    // Normalize the template id so a value persisted from an older build
    // (or a hand-edited localStorage entry) never breaks the UI.
    return {
      templateId: getTemplateById(candidate.templateId).id,
      prompt: candidate.prompt,
    };
  } catch {
    return getDefaultPromptSettings();
  }
}

// Removes the prompt settings from localStorage.
// Currently exposed for symmetry with the chat history helpers; the UI
// uses "Reset to default prompt" instead of a full wipe.
export function clearPromptSettings(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}