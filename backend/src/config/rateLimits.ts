// Centralized rate-limit configuration.
//
// Strict per-IP limits are enabled only in production. During local
// development they are skipped by default so that iterating on the
// streaming pipeline does not push the developer into 429 territory.
// Set RATE_LIMIT_STRICT=true to force strict limits in development.
//
// The four-layer model (burst / sustained / daily / global) protects
// the shared free-tier quota of Google Gemini, Groq, and OpenRouter.
// A single IP must not be able to burn through the entire daily budget,
// and a distributed burst must not be able to exhaust it either.
//
// v0.12.3: the minIntervalMs knob was removed together with the
// min-interval middleware. That middleware rejected the second request
// of a Compare pair (both fetches leave the same tab within
// milliseconds), which broke Compare mode. burstLimiter (3 requests per
// 10 seconds) already covers the "machine-gun" case without penalizing
// legitimate parallel requests.
//
// v0.13.0: MODEL_LIMITS was added on top of the existing four-layer
// chain. The upstream free-tier quota is shared per API key, not per
// IP, so the general daily/global limiters alone cannot prevent a
// single IP from exhausting a specific model.
//
// v0.15.1: the per-model rules for OpenRouter free models are no
// longer listed explicitly. Instead, getModelLimitRule() applies a
// dedicated OPENROUTER_FREE_LIMIT rule to any model whose id ends with
// ":free". This makes the quota automatically correct for every
// OpenRouter free model the dynamic whitelist returns, including
// models that were not known when this file was written.
//
// v0.15.2: the entry for gemini-flash-latest was removed together with
// the model itself (it duplicated gemini-3.8-flash). The remaining
// three Gemini models keep the same per-model budget.

const IS_PROD = process.env.NODE_ENV === 'production';
const FORCE_STRICT = process.env.RATE_LIMIT_STRICT === 'true';

// Master switch: true only in production or when explicitly forced.
export const STRICT_LIMITS_ENABLED: boolean = IS_PROD || FORCE_STRICT;

export const RATE_LIMITS = {
  // Reject bursts: at most 3 requests in any 10-second window.
  burst: { windowMs: 10_000, max: 3 },
  // Sustained working budget: at most 10 requests per 15 minutes.
  sustained: { windowMs: 15 * 60_000, max: 10 },
  // Hard daily ceiling per IP.
  daily: { windowMs: 24 * 60 * 60_000, max: 40 },
  // Global ceiling across all IPs to protect the shared free-tier quota.
  global: { windowMs: 24 * 60 * 60_000, max: 800 },
} as const;

// --- v0.13.0 / v0.15.1: per-model quota ---------------------------------------

// A per-model quota rule. Both layers are enforced per 24-hour window:
//   - perIpMax  - per-IP daily cap for this model.
//   - globalMax - global daily cap across all IPs for this model.
export interface ModelLimitRule {
  perIpMax: number;
  globalMax: number;
  windowMs: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

// Google Gemini free-tier quota is ~20 RPD per model. The per-IP cap
// of 2 lets a user sample every Gemini model a couple of times per day
// without ever being able to burn a single model's quota alone. The
// global cap of 14 leaves headroom below the 20 RPD upstream ceiling
// for warm-up / health-check noise and for occasional double-counting
// caused by cold-start resets.
//
// Groq free-tier quota is significantly higher (hundreds to a few
// thousand RPD per model depending on the model). The per-IP cap of 15
// keeps the dailyLimiter (40/24h) as the real user-facing ceiling,
// while the global cap of 600 per model leaves room for concurrent
// users without approaching the upstream limit.
//
// Only "static" (stably known) models are listed here. OpenRouter free
// models are handled dynamically by getModelLimitRule() below, so that
// the quota automatically applies to every model the whitelist returns
// without requiring edits to this file whenever the whitelist changes.
//
// Note: gemini-flash-latest is intentionally absent. It was removed
// from the project as a duplicate of gemini-3.8-flash, so no quota
// bucket is needed for it. Any legacy session that still references
// the old id falls back to DEFAULT_MODEL_LIMIT below.
export const MODEL_LIMITS: Record<string, ModelLimitRule> = {
  'gemini-3.8-flash':    { perIpMax: 2, globalMax: 14, windowMs: DAY_MS },
  'gemini-3.6-flash':    { perIpMax: 2, globalMax: 14, windowMs: DAY_MS },
  'gemini-3.5-flash':    { perIpMax: 2, globalMax: 14, windowMs: DAY_MS },
  'openai/gpt-oss-120b': { perIpMax: 15, globalMax: 600, windowMs: DAY_MS },
  'openai/gpt-oss-20b':  { perIpMax: 15, globalMax: 600, windowMs: DAY_MS },
  'qwen/qwen3.8-27b':    { perIpMax: 15, globalMax: 600, windowMs: DAY_MS },
};

// Per-model rule applied to every OpenRouter free model, regardless of
// whether it currently appears in the dynamic whitelist.
//
// OpenRouter free-tier quota is a single 50 RPD budget shared across
// ALL free models per API key. The whitelist is capped at exactly three
// models (see services/openrouterModels.ts), and each is capped at
// globalMax = 14, so the combined ceiling is 3 x 14 = 42 requests per
// day - safely below the 50 RPD upstream limit even under concurrent
// users.
//
// The per-IP cap of 2 (per model) is intentionally tight: three models
// x 2 requests = 6 requests per user per day across the entire
// OpenRouter free tier, which meaningfully protects the shared budget.
export const OPENROUTER_FREE_LIMIT: ModelLimitRule = {
  perIpMax: 2,
  globalMax: 14,
  windowMs: DAY_MS,
};

// Fallback rule for any model that is not explicitly listed and is not
// an OpenRouter free model. It is deliberately conservative: an
// unknown model should never be able to burn through the shared
// free-tier quota.
export const DEFAULT_MODEL_LIMIT: ModelLimitRule = {
  perIpMax: 5,
  globalMax: 100,
  windowMs: DAY_MS,
};

// Resolves the applicable quota rule for the given model id.
//
// Lookup order:
//   1. Exact match in MODEL_LIMITS (static Groq / Gemini models).
//   2. ":free" suffix -> OPENROUTER_FREE_LIMIT. OpenRouter uses the
//      ":free" suffix as the canonical marker for free-tier endpoints,
//      so this branch covers every model the dynamic whitelist can
//      return, including models that do not yet exist when this file
//      was written.
//   3. DEFAULT_MODEL_LIMIT for anything else.
//
// This function is the single source of truth for model quota across
// the whole backend: modelQuotaLimiter.ts (both peek and consume
// phases), the /api/quota endpoint, and any future consumer all call
// it, so a change to the rule selection logic propagates everywhere.
export function getModelLimitRule(model: string): ModelLimitRule {
  const exact = MODEL_LIMITS[model];
  if (exact) {
    return exact;
  }
  if (model.endsWith(':free')) {
    return OPENROUTER_FREE_LIMIT;
  }
  return DEFAULT_MODEL_LIMIT;
}