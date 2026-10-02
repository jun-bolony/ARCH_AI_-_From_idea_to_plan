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