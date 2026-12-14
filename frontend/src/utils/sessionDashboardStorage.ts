// Persistent visibility preference for the session dashboard.
//
// The dashboard is collapsed by default. Storage failures are intentionally
// ignored so the control remains usable when browser storage is unavailable.

const STORAGE_KEY = 'ai-session-dashboard-expanded';

export function loadSessionDashboardExpanded(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveSessionDashboardExpanded(expanded: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, String(expanded));
  } catch {
    // Keep the in-memory state even when browser storage is unavailable.
  }
}
