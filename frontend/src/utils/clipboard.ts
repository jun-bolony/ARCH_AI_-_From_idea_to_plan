// frontend/src/utils/clipboard.ts
//
// Clipboard helper. Prefers the async Clipboard API and falls back to
// the legacy document.execCommand('copy') path when the async API is
// unavailable (older browsers, non-secure contexts, or permission
// denials). Returns a boolean instead of throwing so callers can drive
// their own feedback surface.

// Copies the given text to the system clipboard. Returns true on
// success, false otherwise. Never throws.
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === 'function'
    ) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the legacy path below.
  }
  return fallbackCopy(text);
}

// Legacy fallback using a hidden textarea and document.execCommand.
// Works in environments without the async Clipboard API. Never throws.
function fallbackCopy(text: string): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-1000px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}