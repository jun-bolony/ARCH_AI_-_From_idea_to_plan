// Centralized rate-limit configuration.
//
// Strict per-IP limits are enabled only in production. During local
// development they are skipped by default so that iterating on the
// streaming pipeline does not push the developer into 429 territory.
// Set RATE_LIMIT_STRICT=true to force strict limits in development.
//
// The four-layer model (burst / sustained / daily / global) protects
// the shared free-tier quota of Google Gemini and Groq. A single IP
// must not be able to burn through the entire daily budget, and a
// distributed burst must not be able to exhaust it either.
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
// single IP from exhausting a specific model. Two layers are therefore
// introduced per model:
//   - perIpMax   - what one IP may spend on this model per day.
//   - globalMax  - what all IPs together may spend on this model per
//                  day. This is the direct analogue of the upstream
//                  free-tier quota.
// A request is admitted only if BOTH checks pass. Requests to a model
// with no explicit entry fall back to DEFAULT_MODEL_LIMIT.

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

// --- v0.13.0: per-model quota -------------------------------------------------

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
export const MODEL_LIMITS: Record<string, ModelLimitRule> = {
  'gemini-flash-latest': { perIpMax: 2, globalMax: 14, windowMs: DAY_MS },
  'gemini-3.8-flash':    { perIpMax: 2, globalMax: 14, windowMs: DAY_MS },
  'gemini-3.6-flash':    { perIpMax: 2, globalMax: 14, windowMs: DAY_MS },
  'gemini-3.5-flash':    { perIpMax: 2, globalMax: 14, windowMs: DAY_MS },
  'openai/gpt-oss-120b': { perIpMax: 15, globalMax: 600, windowMs: DAY_MS },
  'openai/gpt-oss-20b':  { perIpMax: 15, globalMax: 600, windowMs: DAY_MS },
  'qwen/qwen3.8-27b':    { perIpMax: 15, globalMax: 600, windowMs: DAY_MS },
};

// Fallback rule for any model that is not explicitly listed. It is
// deliberately conservative: an unknown model should never be able to
// burn through the shared free-tier quota.
export const DEFAULT_MODEL_LIMIT: ModelLimitRule = {
  perIpMax: 5,
  globalMax: 100,
  windowMs: DAY_MS,
};