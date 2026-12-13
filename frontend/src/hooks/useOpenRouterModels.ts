// frontend/src/hooks/useOpenRouterModels.ts
//
// v0.15.1: fetches the dynamic OpenRouter free-model whitelist from
// the backend and registers it in the model registry.
//
// Usage: call once near the top of ChatPage (or any parent that renders
// the model selector). The hook performs its own fetch on mount,
// returns loading / error state for optional UI feedback, and
// registers the fetched models in utils/modelRegistry so that
// getModelLabel() and getAllModels() see them.
//
// The backend endpoint (GET /api/models/openrouter-free) is designed
// to always succeed: it returns exactly 3 entries, falling back to a
// hardcoded list on upstream failure. A network failure between the
// frontend and the backend is the only realistic failure mode, and the
// hook handles it by leaving the registry unchanged (so the UI keeps
// showing the static Groq + Google list) and exposing the error for
// optional logging.
//
// BASE_URL resolution matches services/api.ts and useBackendHealth.ts:
// VITE_API_URL with trailing slashes removed, empty string in dev so
// that requests go through the Vite proxy.

import { useEffect, useState } from 'react';
import { registerDynamicModels } from '../utils/modelRegistry';
import type { AvailableModel } from '../types/chat';

const BASE_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');

interface OpenRouterFreeModelApi {
  id: string;
  name: string;
  contextLength: number;
  supportedParameters: string[];
}

interface LoadState {
  loading: boolean;
  error: string | null;
  loaded: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function toAvailableModels(data: unknown): AvailableModel[] {
  if (!Array.isArray(data)) {
    return [];
  }
  const result: AvailableModel[] = [];
  for (const item of data) {
    if (!isRecord(item)) {
      continue;
    }
    const id = item.id;
    const name = item.name;
    if (typeof id !== 'string' || id.length === 0) {
      continue;
    }
    const rawLabel =
      typeof name === 'string' && name.length > 0 ? name : id;
    const label = rawLabel.replace(/\s*\((?:Groq|Google|OpenRouter)\)\s*$/i, '');
    result.push({ value: id, label, provider: 'openrouter' });
  }
  return result;
}

export function useOpenRouterModels(): LoadState {
  const [state, setState] = useState<LoadState>({
    loading: true,
    error: null,
    loaded: false,
  });

  useEffect(() => {
    let cancelled = false;

    fetch(`${BASE_URL}/api/models/openrouter-free`)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return response.json() as Promise<unknown>;
      })
      .then((payload) => {
        if (cancelled) {
          return;
        }
        if (!isRecord(payload) || payload.success !== true) {
          throw new Error('Malformed response from /api/models/openrouter-free');
        }
        const mapped = toAvailableModels(payload.data);
        if (mapped.length > 0) {
          registerDynamicModels(mapped);
        }
        setState({ loading: false, error: null, loaded: true });
      })
      .catch((err: unknown) => {
        if (cancelled) {
          return;
        }
        const message = err instanceof Error ? err.message : 'Unknown error';
        // Log once. The UI keeps working with static models; the caller
        // can surface this state in a non-blocking way if desired.
        console.error('[OpenRouter] Failed to load dynamic model list:', message);
        setState({ loading: false, error: message, loaded: false });
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}

// Type-only re-export for callers that want to type against the
// backend response without importing the internal interface.
export type { OpenRouterFreeModelApi };