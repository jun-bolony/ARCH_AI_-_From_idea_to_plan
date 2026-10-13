// frontend/src/hooks/useQuotaStatus.ts
//
// v0.13.0: hook that owns the client-side view of the per-model quota.
//
// Two update sources:
//   1. An initial (and optional manual) GET /api/quota on mount. This
//      seeds the state with the rules and with the caller's current
//      remaining counts.
//   2. The SSE quota payload emitted by the backend immediately before
//      [DONE] on every successful chat response. applyStreamQuota
//      folds that payload into the state without a round-trip.
//
// BASE_URL is resolved with the same logic used by services/api.ts so
// that dev requests go through the Vite proxy and prod requests hit
// the full Render URL.
//
// A 404 (older backend without /api/quota) or any network failure
// leaves the state at null; the ModelQuotaBadge simply does not render
// and the UI behaves exactly like v0.12.x.

import { useCallback, useEffect, useState } from 'react';
import type { QuotaPayload } from '../services/api';

const RAW_BASE_URL: string = import.meta.env.VITE_API_URL || '';
const BASE_URL: string = RAW_BASE_URL.replace(/\/+$/, '');

export interface ModelLimitRule {
  perIpMax: number;
  globalMax: number;
  windowMs: number;
}

export interface QuotaStatus {
  limits: Record<string, ModelLimitRule>;
  remaining: Record<string, number>;
}

export interface UseQuotaStatusResult {
  quota: QuotaStatus | null;
  refresh: () => void;
  applyStreamQuota: (payload: QuotaPayload) => void;
}

// Validates an unknown value fetched from GET /api/quota as a
// QuotaStatus. Returns null when the shape is not recognized.
function parseQuotaStatus(value: unknown): QuotaStatus | null {
  if (!value || typeof value !== 'object') {
    return null;
  }
  const raw = value as {
    limits?: unknown;
    remaining?: unknown;
  };
  if (
    !raw.limits ||
    typeof raw.limits !== 'object' ||
    !raw.remaining ||
    typeof raw.remaining !== 'object'
  ) {
    return null;
  }

  const limits: Record<string, ModelLimitRule> = {};
  for (const [model, rule] of Object.entries(
    raw.limits as Record<string, unknown>,
  )) {
    if (!rule || typeof rule !== 'object') {
      continue;
    }
    const r = rule as {
      perIpMax?: unknown;
      globalMax?: unknown;
      windowMs?: unknown;
    };
    if (
      typeof r.perIpMax !== 'number' ||
      typeof r.globalMax !== 'number' ||
      typeof r.windowMs !== 'number'
    ) {
      continue;
    }
    limits[model] = {
      perIpMax: r.perIpMax,
      globalMax: r.globalMax,
      windowMs: r.windowMs,
    };
  }

  const remaining: Record<string, number> = {};
  for (const [model, value] of Object.entries(
    raw.remaining as Record<string, unknown>,
  )) {
    if (typeof value === 'number' && Number.isFinite(value)) {
      remaining[model] = value;
    }
  }

  return { limits, remaining };
}

export function useQuotaStatus(): UseQuotaStatusResult {
  const [quota, setQuota] = useState<QuotaStatus | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3000);

    fetch(`${BASE_URL}/api/quota`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Status ${response.status}`);
        }
        return response.json();
      })
      .then((payload: unknown) => {
        if (!payload || typeof payload !== 'object') {
          return;
        }
        const p = payload as { success?: unknown; data?: unknown };
        if (p.success !== true) {
          return;
        }
        const parsed = parseQuotaStatus(p.data);
        if (parsed) {
          setQuota(parsed);
        }
      })
      .catch(() => {
        // Silent: absence of quota info is not a chat error. The badge
        // simply does not render.
      })
      .finally(() => {
        window.clearTimeout(timer);
      });

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [refreshToken]);

  const refresh = useCallback((): void => {
    setRefreshToken((prev) => prev + 1);
  }, []);

  const applyStreamQuota = useCallback((payload: QuotaPayload): void => {
    setQuota((prev) => {
      if (!prev) {
        return prev;
      }
      return {
        ...prev,
        remaining: {
          ...prev.remaining,
          [payload.model]: payload.remaining,
        },
      };
    });
  }, []);

  return { quota, refresh, applyStreamQuota };
}