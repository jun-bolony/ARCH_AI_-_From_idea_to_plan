import rateLimit from 'express-rate-limit';
import { STRICT_LIMITS_ENABLED, RATE_LIMITS } from '../config/rateLimits';

// Skip strict limits in development unless RATE_LIMIT_STRICT=true.
const skipWhenRelaxed = (): boolean => !STRICT_LIMITS_ENABLED;

// ---------------------------------------------------------------------------
// Legacy limiters (kept for backward compatibility).
//
// They are retained so that any external import or future mount point
// continues to resolve. The strict chain below is what protects the
// /api/chat endpoint in production.
// ---------------------------------------------------------------------------

// General limiter for all API endpoints.
// 100 requests per 15 minutes per IP keeps us well below
// the free-tier limits of both Google (15 RPM) and Groq (30 RPM).
export const rateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests, please try again later.',
  },
});

// Stricter limiter for future authentication endpoints.
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many attempts, please try again later.',
  },
});

// ---------------------------------------------------------------------------
// Strict per-IP chain (v0.12.3).
//
// Mount order matters: minInterval -> burst -> sustained -> daily -> global.
// The cheapest and most frequent check runs first so that a "machine-gun"
// sender is rejected before consuming the global budget, which is meant
// to be spent only on genuine traffic.
// ---------------------------------------------------------------------------

// Burst: rejects more than 3 requests in any 10-second window.
export const burstLimiter = rateLimit({
  windowMs: RATE_LIMITS.burst.windowMs,
  max: RATE_LIMITS.burst.max,
  skip: skipWhenRelaxed,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests in a short window. Please slow down.',
  },
});

// Sustained: main per-IP working budget (10 requests / 15 minutes).
export const sustainedLimiter = rateLimit({
  windowMs: RATE_LIMITS.sustained.windowMs,
  max: RATE_LIMITS.sustained.max,
  skip: skipWhenRelaxed,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Rate limit exceeded. Please try again later.',
  },
});

// Daily: hard per-IP ceiling over a 24-hour window.
export const dailyLimiter = rateLimit({
  windowMs: RATE_LIMITS.daily.windowMs,
  max: RATE_LIMITS.daily.max,
  skip: skipWhenRelaxed,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Daily request limit reached. Please try again tomorrow.',
  },
});

// Global: shared counter across all IPs. Protects the free-tier quota of
// Google Gemini and Groq from being burned through by distributed traffic.
// Uses a constant key so every request hits the same bucket. In-memory by
// design (Zero Server Storage policy); a process restart resets the window,
// which is an acceptable trade-off for a portfolio project.
export const globalLimiter = rateLimit({
  windowMs: RATE_LIMITS.global.windowMs,
  max: RATE_LIMITS.global.max,
  skip: skipWhenRelaxed,
  keyGenerator: () => 'global',
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Service capacity reached. Please try again later.',
  },
});