const BACKGROUND_ANIMATION_STORAGE_KEY = 'ai-background-animation-enabled';
const BACKGROUND_ANIMATION_PAUSED_STORAGE_KEY = 'ai-background-animation-paused';
const BACKGROUND_ANIMATION_OPACITY_STORAGE_KEY = 'ai-background-animation-opacity';

export interface BackgroundAnimationSettings {
  enabled: boolean;
  paused: boolean;
  opacity: number;
}

export const DEFAULT_BACKGROUND_ANIMATION_SETTINGS: BackgroundAnimationSettings = {
  enabled: true,
  paused: false,
  opacity: 100,
};

function readStoredBoolean(key: string, fallback: boolean): boolean {
  try {
    const value = window.localStorage.getItem(key);
    if (value === 'true') {
      return true;
    }
    if (value === 'false') {
      return false;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

function readStoredOpacity(): number {
  try {
    const storedValue = window.localStorage.getItem(
      BACKGROUND_ANIMATION_OPACITY_STORAGE_KEY,
    );
    if (storedValue === null) {
      return DEFAULT_BACKGROUND_ANIMATION_SETTINGS.opacity;
    }

    const parsedValue = Number(storedValue);
    if (!Number.isFinite(parsedValue)) {
      return DEFAULT_BACKGROUND_ANIMATION_SETTINGS.opacity;
    }

    return Math.min(100, Math.max(0, Math.round(parsedValue)));
  } catch {
    return DEFAULT_BACKGROUND_ANIMATION_SETTINGS.opacity;
  }
}

/** Load background animation settings, preserving the original enabled key. */
export function loadBackgroundAnimationSettings(): BackgroundAnimationSettings {
  return {
    enabled: readStoredBoolean(
      BACKGROUND_ANIMATION_STORAGE_KEY,
      DEFAULT_BACKGROUND_ANIMATION_SETTINGS.enabled,
    ),
    paused: readStoredBoolean(
      BACKGROUND_ANIMATION_PAUSED_STORAGE_KEY,
      DEFAULT_BACKGROUND_ANIMATION_SETTINGS.paused,
    ),
    opacity: readStoredOpacity(),
  };
}

/** Persist background animation settings without blocking the UI. */
export function saveBackgroundAnimationSettings(
  settings: BackgroundAnimationSettings,
): void {
  try {
    window.localStorage.setItem(
      BACKGROUND_ANIMATION_STORAGE_KEY,
      String(settings.enabled),
    );
    window.localStorage.setItem(
      BACKGROUND_ANIMATION_PAUSED_STORAGE_KEY,
      String(settings.paused),
    );
    window.localStorage.setItem(
      BACKGROUND_ANIMATION_OPACITY_STORAGE_KEY,
      String(Math.min(100, Math.max(0, Math.round(settings.opacity)))),
    );
  } catch {
    // Storage can be unavailable in private browsing or restricted contexts.
  }
}
