// Polls the backend /api/health endpoint until it responds OK.
//
// Used by App.tsx to gate the main application behind a WakeUpScreen
// while Render is cold-starting the backend service. The hook is
// intentionally simple:
//   - It fires one GET request with a 3 second timeout.
//   - On success (HTTP 2xx), it flips isBackendReady to true and stops
//     polling.
//   - On failure or timeout, it retries every 2 seconds until unmount.
//   - elapsedSeconds ticks upward while the backend is still asleep so
//     the WakeUpScreen can show a live counter.
//
// The base URL logic mirrors services/api.ts so the hook works both in
// development (Vite proxy at /api) and in production (VITE_API_URL).
import { useEffect, useRef, useState } from 'react';

const RAW_BASE_URL: string = import.meta.env.VITE_API_URL || '';
const BASE_URL: string = RAW_BASE_URL.replace(/\/+$/, '');

const HEALTH_PATH = '/api/health';
const REQUEST_TIMEOUT_MS = 3000;
const POLL_INTERVAL_MS = 2000;
const TICK_INTERVAL_MS = 250;

export interface BackendHealthState {
  isBackendReady: boolean;
  elapsedSeconds: number;
}

export function useBackendHealth(): BackendHealthState {
  const [isBackendReady, setIsBackendReady] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const startedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    if (isBackendReady) {
      return;
    }

    let cancelled = false;
    let retryTimer: number | undefined;

    const tickInterval = window.setInterval(() => {
      setElapsedSeconds(
        Math.floor((Date.now() - startedAtRef.current) / 1000),
      );
    }, TICK_INTERVAL_MS);

    const checkHealth = async (): Promise<void> => {
      if (cancelled) {
        return;
      }

      const controller = new AbortController();
      const timeoutId = window.setTimeout(
        () => controller.abort(),
        REQUEST_TIMEOUT_MS,
      );

      try {
        const response = await fetch(`${BASE_URL}${HEALTH_PATH}`, {
          method: 'GET',
          signal: controller.signal,
          cache: 'no-store',
        });
        if (response.ok) {
          if (!cancelled) {
            setIsBackendReady(true);
          }
          return;
        }
      } catch {
        // Network error or timeout: backend is not up yet. Fall
        // through to the retry scheduling below.
      } finally {
        window.clearTimeout(timeoutId);
      }

      if (!cancelled) {
        retryTimer = window.setTimeout(() => {
          void checkHealth();
        }, POLL_INTERVAL_MS);
      }
    };

    void checkHealth();

    return () => {
      cancelled = true;
      window.clearInterval(tickInterval);
      if (retryTimer !== undefined) {
        window.clearTimeout(retryTimer);
      }
    };
  }, [isBackendReady]);

  return { isBackendReady, elapsedSeconds };
}