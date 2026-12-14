// Persistent visibility preference for the left sidebar toolbar.
// The toolbar is expanded by default; unavailable storage is non-fatal.

const STORAGE_KEY = 'ai-left-toolbar-expanded';

export function loadLeftToolbarExpanded(): boolean {
  if (typeof window === 'undefined') {
    return true;
  }

  try {
    return window.localStorage.getItem(STORAGE_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function saveLeftToolbarExpanded(expanded: boolean): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, String(expanded));
  } catch {
    // Keep the in-memory state even when browser storage is unavailable.
  }
}
