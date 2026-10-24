// backend/src/services/openrouterModels.ts
//
// v0.15.1: dynamic whitelist for OpenRouter free models.
//
// The list of free models on OpenRouter changes every few weeks: new
// models appear, old ones are deprecated or move to a paid tier. A
// static array in aiProviders.ts cannot stay accurate. This module
// fetches the current list from OpenRouter, filters it to models that
// are both free and JSON-mode capable, and caches the result in memory.
//
// Filtering criteria:
//   - The model id must end with ":free". That is OpenRouter's
//     canonical marker for free-tier endpoints; anything without the
//     suffix is a paid model and would violate the project's
//     free-development rule.
//   - The model must declare support for structured outputs, either
//     via the "structured_outputs" or the "response_format" parameter.
//     ARCHITECT_SYSTEM_PROMPT and parseProjectResponse depend on the
//     provider honoring response_format: { type: "json_object" }.
//
// The result is capped at MAX_FREE_MODELS = 3 entries. If fewer than
// three models pass the filter, the gap is filled from
// FALLBACK_MODELS so that the UI always offers exactly three options.
//
// On API failure (network error, upstream 5xx, missing API key), the
// hardcoded FALLBACK_MODELS list is returned. It contains the same
// three models that were previously hardcoded in aiProviders.ts, so
// the UI never breaks.
//
// The cache is in-memory only. It resets on process restart, which is
// an accepted trade-off consistent with the Zero Server Storage
// policy. Cron-Job.org keeps the Render instance warm, so the cache
// usually survives for many hours.

import { providers } from '../config/aiProviders';

export interface OpenRouterFreeModel {
  id: string;
  name: string;
  contextLength: number;
  supportedParameters: string[];
}

// The whitelist is capped at exactly this many entries. Combined with
// the per-model quota (perIpMax: 2 in OPENROUTER_FREE_LIMIT), a single
// user can spend up to 6 requests per day across all OpenRouter free
// models (3 models x 2 requests each), which keeps the shared 50 RPD
// upstream quota safe even under concurrent users.
const MAX_FREE_MODELS = 3;

// Hardcoded fallback used when OpenRouter's /models endpoint is
// unreachable. These are the three models that were curated statically
// before the whitelist became dynamic. They are known to support JSON
// mode and to be available on the free tier. Keeping them as a
// fallback ensures the frontend always has usable options even during
// a cold start when the API is briefly unavailable.
const FALLBACK_MODELS: OpenRouterFreeModel[] = [
  {
    id: 'nvidia/nemotron-3-super-120b-a12b:free',
    name: 'Nemotron 3 Super 120B',
    contextLength: 131072,
    supportedParameters: ['response_format'],
  },
  {
    id: 'minimax/minimax-m3:free',
    name: 'MiniMax M3',
    contextLength: 1000000,
    supportedParameters: ['response_format'],
  },
  {
    id: 'qwen/qwen3.6-plus:free',
    name: 'Qwen 3.6 Plus',
    contextLength: 131072,
    supportedParameters: ['response_format'],
  },
];

// Cache TTL. Six hours is a balance between freshness (new free models
// are picked up on the next request after they appear upstream) and
// load on the OpenRouter /models endpoint.
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

let cachedModels: OpenRouterFreeModel[] | null = null;
let cacheTimestamp = 0;
let inflightRequest: Promise<OpenRouterFreeModel[]> | null = null;

interface RawOpenRouterModel {
  id?: unknown;
  name?: unknown;
  context_length?: unknown;
  supported_parameters?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function toSupportedParameters(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((item): item is string => typeof item === 'string');
}

function supportsStructuredOutputs(params: string[]): boolean {
  return (
    params.includes('structured_outputs') ||
    params.includes('response_format')
  );
}

function normalizeModel(
  raw: RawOpenRouterModel,
): OpenRouterFreeModel | null {
  if (typeof raw.id !== 'string' || raw.id.length === 0) {
    return null;
  }
  const name =
    typeof raw.name === 'string' && raw.name.length > 0
      ? raw.name
      : raw.id;
  const contextLength =
    typeof raw.context_length === 'number' ? raw.context_length : 0;
  const supportedParameters = toSupportedParameters(raw.supported_parameters);

  return {
    id: raw.id,
    name,
    contextLength,
    supportedParameters,
  };
}

// Fetches the current list of free + JSON-capable models from
// OpenRouter, caps it at MAX_FREE_MODELS, and fills any remaining slot
// from FALLBACK_MODELS. Never throws: on API failure it returns the
// hardcoded fallback list.
async function fetchFreeModels(): Promise<OpenRouterFreeModel[]> {
  const config = providers.openrouter;
  const apiKey = process.env[config.apiKeyEnvVar];

  if (!apiKey) {
    console.warn(
      '[OpenRouter] API key is not configured; returning fallback whitelist.',
    );
    return FALLBACK_MODELS.slice();
  }

  try {
    const response = await fetch(`${config.baseURL}/models`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`OpenRouter /models returned HTTP ${response.status}`);
    }

    const payload = (await response.json()) as { data?: unknown };
    const rawModels = Array.isArray(payload.data) ? payload.data : [];

    const filtered: OpenRouterFreeModel[] = [];
    for (const raw of rawModels) {
      if (!isRecord(raw)) {
        continue;
      }
      if (typeof raw.id !== 'string' || !raw.id.endsWith(':free')) {
        continue;
      }
      const normalized = normalizeModel(raw as RawOpenRouterModel);
      if (!normalized) {
        continue;
      }
      if (!supportsStructuredOutputs(normalized.supportedParameters)) {
        continue;
      }
      filtered.push(normalized);
    }

    // OpenRouter's /models endpoint returns models in its own internal
    // ranking order (a mix of popularity, freshness, and their
    // editorial picks). Taking the first N entries preserves that
    // ranking without imposing our own heuristic.
    const result = filtered.slice(0, MAX_FREE_MODELS);

    // Fill any remaining slot from the fallback list so the UI always
    // sees exactly MAX_FREE_MODELS entries.
    if (result.length < MAX_FREE_MODELS) {
      for (const fallback of FALLBACK_MODELS) {
        if (result.length >= MAX_FREE_MODELS) {
          break;
        }
        if (result.some((m) => m.id === fallback.id)) {
          continue;
        }
        result.push(fallback);
      }
    }

    return result;
  } catch (err) {
    console.error('[OpenRouter] Failed to fetch free models:', err);
    return FALLBACK_MODELS.slice();
  }
}

// Returns the current free-model whitelist. On first call (and after
// cache expiry) it fetches from OpenRouter; concurrent callers are
// coalesced into a single upstream request. Never throws.
export async function getOpenRouterFreeModels(): Promise<OpenRouterFreeModel[]> {
  const now = Date.now();
  if (cachedModels && now - cacheTimestamp < CACHE_TTL_MS) {
    return cachedModels;
  }
  if (inflightRequest) {
    return inflightRequest;
  }
  inflightRequest = fetchFreeModels()
    .then((models) => {
      cachedModels = models;
      cacheTimestamp = Date.now();
      return models;
    })
    .finally(() => {
      inflightRequest = null;
    });
  return inflightRequest;
}

// Synchronous accessor for code paths that cannot await (notably the
// /api/quota handler in server.ts). Returns the cached whitelist, or
// FALLBACK_MODELS when the cache has not been populated yet. This
// guarantees that /api/quota always reports per-IP quota entries for
// all three current models immediately after a cold start, without
// blocking on an async API call.
export function getCachedOpenRouterFreeModels(): OpenRouterFreeModel[] {
  return (cachedModels ?? FALLBACK_MODELS).slice();
}