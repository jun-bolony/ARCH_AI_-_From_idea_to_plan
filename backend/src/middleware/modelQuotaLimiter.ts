// backend/src/middleware/modelQuotaLimiter.ts
//
// v0.13.0: two-layer per-model quota enforcement.
//
// Layer 1 (per IP per model): what one IP may spend on this specific
// model per day. This is the user-facing "your remaining requests for
// this model" number.
//
// Layer 2 (global per model): what all IPs together may spend on this
// specific model per day. This mirrors the upstream API key quota:
// Google, Groq, and OpenRouter count requests per key, not per IP, so
// without this layer a handful of IPs could still exhaust the shared
// upstream budget even if each individual IP stayed under its own cap.
//
// v0.13.1: the middleware was split into two phases so that the
// model-quota rejection takes priority over the burst limiter.
//
//   - modelQuotaPeek    - read-only. Runs at the very start of the
//                         /api/chat chain, BEFORE the general
//                         burst / sustained / daily / global chain.
//                         If the model is already exhausted for this
//                         IP (or globally), the request is rejected
//                         immediately, so the user sees the
//                         model-quota message even when they are also
//                         inside a burst window.
//
//   - modelQuotaConsume - mutating. Runs at the very end of the chain,
//                         AFTER the general chain has admitted the
//                         request. Only at this point are the per-IP
//                         and global counters incremented, so a
//                         request rejected by burst / sustained /
//                         daily / global never burns model quota.
//
// The per-IP rejection uses code MODEL_QUOTA_EXCEEDED (distinct from
// RATE_LIMITED, which is reserved for the burst / sustained chain) so
// the frontend can show a specific "you have reached your daily limit
// for this model" message instead of the generic "slow down" text.
//
// The global rejection keeps code QUOTA_EXCEEDED, which already has
// its own message on the frontend.
//
// A request is admitted only if BOTH layers have room. Quota
// consumption in the consume phase is deliberately not rolled back
// when the global layer rejects a request that already passed the
// per-IP layer: the request will not be served anyway, and one
// "wasted" per-IP unit is preferable to a race-prone rollback path.
// The peek phase will catch this case on the next request.
//
// v0.15.1: the per-model rule is now resolved through
// getModelLimitRule(model) instead of a direct MODEL_LIMITS lookup.
// This routes every OpenRouter ":free" model to
// OPENROUTER_FREE_LIMIT, so the quota automatically applies to any
// model returned by the dynamic whitelist without requiring an edit to
// rateLimits.ts whenever the whitelist changes.

import type { Request, Response, NextFunction } from 'express';
import { getModelLimitRule } from '../config/rateLimits';
import { consume, getRemaining } from '../utils/quotaStore';

// Shape of the value attached to res.locals.quota by the consume phase.
// Read by chatController.ts to emit the SSE quota payload.
export interface QuotaLocals {
  model: string;
  remaining: number;
  resetAt: number;
}

// Extracts the requested model id from the parsed request body. Returns
// null when the body has no model field (the chatController will then
// fall back to the default model). Returning null makes both phases
// no-ops for such requests, which is the safest behavior: the general
// rate-limit chain still protects the endpoint, and the shared
// upstream quota is protected by the explicit MODEL_LIMITS entries
// whenever a concrete model is requested.
function getRequestedModel(req: Request): string | null {
  const body = req.body as { model?: unknown } | undefined;
  const rawModel = body?.model;
  if (typeof rawModel !== 'string' || rawModel.length === 0) {
    return null;
  }
  return rawModel;
}

// Read-only check. Runs FIRST in the /api/chat chain so that a request
// to an already-exhausted model is rejected before any of the general
// limiters (burst / sustained / daily / global) have a chance to fire.
// This is what gives the model-quota message priority over the burst
// message.
//
// The response code is MODEL_QUOTA_EXCEEDED for a per-IP exhaustion
// and QUOTA_EXCEEDED for a global exhaustion; both have their own
// distinct messages on the frontend.
export function modelQuotaPeek(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const model = getRequestedModel(req);
  if (!model) {
    next();
    return;
  }

  const rule = getModelLimitRule(model);
  const ip = req.ip ?? 'unknown';

  const ipRemaining = getRemaining(`ip:${ip}:${model}`, rule.perIpMax);
  if (ipRemaining <= 0) {
    res.status(429).json({
      success: false,
      code: 'MODEL_QUOTA_EXCEEDED',
      message:
        `You have reached your daily request limit for ${model}. ` +
        `Pick another model or come back tomorrow.`,
    });
    return;
  }

  const globalRemaining = getRemaining(`global:${model}`, rule.globalMax);
  if (globalRemaining <= 0) {
    res.status(429).json({
      success: false,
      code: 'QUOTA_EXCEEDED',
      message:
        `The global daily quota for ${model} is exhausted. ` +
        `Try another model or come back later.`,
    });
    return;
  }

  next();
}

// Mutating check. Runs LAST in the /api/chat chain, after every other
// limiter has admitted the request, so that requests rejected by the
// general chain never burn model quota.
//
// Increments the per-IP and global counters and exposes the
// post-consume per-IP remaining count on res.locals.quota for the SSE
// payload emitted by chatController.ts.
export function modelQuotaConsume(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const model = getRequestedModel(req);
  if (!model) {
    next();
    return;
  }

  const rule = getModelLimitRule(model);
  const ip = req.ip ?? 'unknown';

  const ipResult = consume(`ip:${ip}:${model}`, rule.perIpMax, rule.windowMs);
  if (!ipResult.ok) {
    // Defensive: modelQuotaPeek should have caught this at the start of
    // the chain. A race is theoretically possible if two requests for
    // the same model from the same IP arrive within the same tick and
    // both pass the peek; the consume phase is the last line of
    // defense. The user-facing code is the same as in the peek phase
    // so the message stays consistent.
    res.status(429).json({
      success: false,
      code: 'MODEL_QUOTA_EXCEEDED',
      message:
        `You have reached your daily request limit for ${model}. ` +
        `Pick another model or come back tomorrow.`,
    });
    return;
  }

  const globalResult = consume(
    `global:${model}`,
    rule.globalMax,
    rule.windowMs,
  );
  if (!globalResult.ok) {
    res.status(429).json({
      success: false,
      code: 'QUOTA_EXCEEDED',
      message:
        `The global daily quota for ${model} is exhausted. ` +
        `Try another model or come back later.`,
    });
    return;
  }

  const quota: QuotaLocals = {
    model,
    remaining: ipResult.remaining,
    resetAt: ipResult.resetAt,
  };
  res.locals.quota = quota;

  next();
}