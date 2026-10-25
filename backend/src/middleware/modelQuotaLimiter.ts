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
//
// v0.15.2 (diagnostic): added opt-in verbose logging controlled by the
// DEBUG_QUOTA environment variable. It exists to diagnose a reported
// issue where opening the app in several browser tabs appears to grant
// fresh per-IP quota on each tab. The logs let an operator distinguish
// between the four plausible causes without any additional tooling:
//
//   1. Multiple Render instances. Every log line carries `pid`; a pid
//      that changes between two requests proves the in-memory
//      quotaStore is being served by two separate processes, and
//      per-IP accounting cannot possibly be shared across them.
//   2. Unstable req.ip behind trust proxy. Every log line carries the
//      resolved `ip` and the raw `x-forwarded-for` header, so an IP
//      that changes between tabs (or a header that resolves to the
//      Render edge IP instead of the client IP) is immediately
//      visible.
//   3. Stale UI. A "peek" line that admits a request followed by a
//      "consume" line that drops the remaining count to zero, while
//      the ModelQuotaBadge in a fresh tab still shows the pre-consume
//      value, points at the frontend cache rather than the backend.
//   4. Bug in the store key. The log lines include the exact per-IP
//      and global keys, so a key mismatch between peek and consume
//      (or between /api/quota and the middleware) is directly
//      comparable.
//
// The flag is off by default; set DEBUG_QUOTA=true in the Render
// environment (or in a local .env) to enable it while diagnosing. The
// logging adds no behavior of its own: it never mutates state, never
// changes control flow, and is fully removed from the hot path when
// the flag is off.
//
// v0.15.3 (fix): the per-IP quota key now uses getClientIp(req)
// instead of req.ip. The diagnostic logs showed that on the Render +
// Cloudflare deployment, req.ip resolves to a Render-internal address
// (10.x.x.x) that changes on every request, which made each request
// land in a fresh per-IP bucket and defeated the per-IP quota layer.
// getClientIp resolves the real client IP from the X-Forwarded-For
// chain (see utils/clientIp.ts). The general limiters (burst /
// sustained / daily / global) are still keyed on req.ip and will
// continue to be bypassed until trust proxy is deepened in server.ts;
// that fix is documented in the deployment notes but is deliberately
// not part of this file to keep the change scoped to quota
// enforcement.

import type { Request, Response, NextFunction } from 'express';
import { getModelLimitRule } from '../config/rateLimits';
import { consume, getRemaining } from '../utils/quotaStore';
import { getClientIp, isPrivateAddress } from '../utils/clientIp';

// Shape of the value attached to res.locals.quota by the consume phase.
// Read by chatController.ts to emit the SSE quota payload.
export interface QuotaLocals {
  model: string;
  remaining: number;
  resetAt: number;
}

// Diagnostic flag. Off by default so production logs stay clean.
const DEBUG_QUOTA = process.env.DEBUG_QUOTA === 'true';

// Structured per-request quota log line. Fields are chosen to answer
// the four diagnostic questions above in a single grep:
//
//   - pid               : are two requests served by the same process?
//   - rawIp             : the unmodified req.ip, for comparison.
//   - clientIp          : the resolved client IP that is used as the
//                         per-IP quota key.
//   - clientIpLooksPrivate : true when clientIp is still a private
//                         address, which means XFF resolution did not
//                         reach the real client and trust proxy is
//                         still misconfigured.
//   - xff               : the raw X-Forwarded-For header.
//   - model             : which model the rule and the keys were built
//                         for.
//   - ipKey / globalKey : the exact store keys used by peek and
//                         consume.
//   - ipRemaining /
//     globalRemaining   : the pre-decision state in peek, the
//                         post-decision state in consume.
//   - phase / note      : which middleware produced the line and what
//                         it decided ("admit", "ip-exhausted", ...).
function debugLog(
  phase: 'peek' | 'consume',
  data: {
    rawIp: string | undefined;
    clientIp: string;
    clientIpLooksPrivate: boolean;
    xff: string | string[] | undefined;
    model: string;
    ipKey?: string;
    globalKey?: string;
    ipRemaining?: number;
    globalRemaining?: number;
    perIpMax?: number;
    globalMax?: number;
    note: string;
  },
): void {
  if (!DEBUG_QUOTA) {
    return;
  }
  console.log(
    '[quota]',
    JSON.stringify({
      ts: new Date().toISOString(),
      phase,
      pid: process.pid,
      ...data,
    }),
  );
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
  // Resolve the stable client IP once and use it both for the quota
  // key and for the diagnostic log.
  const clientIp = getClientIp(req);
  const clientIpLooksPrivate = isPrivateAddress(clientIp);
  const model = getRequestedModel(req);

  if (!model) {
    debugLog('peek', {
      rawIp: req.ip,
      clientIp,
      clientIpLooksPrivate,
      xff: req.headers['x-forwarded-for'],
      model: '<missing>',
      note: 'no-model-skip',
    });
    next();
    return;
  }

  const rule = getModelLimitRule(model);
  const ipKey = `ip:${clientIp}:${model}`;
  const globalKey = `global:${model}`;

  // Both counters are read up front so that a single diagnostic line
  // shows the complete state the decision is based on. getRemaining is
  // pure (read-only, no side effects), so computing the global counter
  // even when the per-IP counter is already exhausted is safe and
  // keeps the original sequential decision semantics intact below.
  const ipRemaining = getRemaining(ipKey, rule.perIpMax);
  const globalRemaining = getRemaining(globalKey, rule.globalMax);

  debugLog('peek', {
    rawIp: req.ip,
    clientIp,
    clientIpLooksPrivate,
    xff: req.headers['x-forwarded-for'],
    model,
    ipKey,
    globalKey,
    ipRemaining,
    globalRemaining,
    perIpMax: rule.perIpMax,
    globalMax: rule.globalMax,
    note:
      ipRemaining <= 0
        ? 'ip-exhausted'
        : globalRemaining <= 0
          ? 'global-exhausted'
          : 'admit',
  });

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
  const clientIp = getClientIp(req);
  const clientIpLooksPrivate = isPrivateAddress(clientIp);
  const model = getRequestedModel(req);

  if (!model) {
    debugLog('consume', {
      rawIp: req.ip,
      clientIp,
      clientIpLooksPrivate,
      xff: req.headers['x-forwarded-for'],
      model: '<missing>',
      note: 'no-model-skip',
    });
    next();
    return;
  }

  const rule = getModelLimitRule(model);
  const ipKey = `ip:${clientIp}:${model}`;
  const globalKey = `global:${model}`;

  const ipResult = consume(ipKey, rule.perIpMax, rule.windowMs);
  if (!ipResult.ok) {
    // Defensive: modelQuotaPeek should have caught this at the start of
    // the chain. A race is theoretically possible if two requests for
    // the same model from the same IP arrive within the same tick and
    // both pass the peek; the consume phase is the last line of
    // defense. The user-facing code is the same as in the peek phase
    // so the message stays consistent.
    debugLog('consume', {
      rawIp: req.ip,
      clientIp,
      clientIpLooksPrivate,
      xff: req.headers['x-forwarded-for'],
      model,
      ipKey,
      globalKey,
      ipRemaining: ipResult.remaining,
      perIpMax: rule.perIpMax,
      globalMax: rule.globalMax,
      note: 'ip-reject-defensive',
    });
    res.status(429).json({
      success: false,
      code: 'MODEL_QUOTA_EXCEEDED',
      message:
        `You have reached your daily request limit for ${model}. ` +
        `Pick another model or come back tomorrow.`,
    });
    return;
  }

  const globalResult = consume(globalKey, rule.globalMax, rule.windowMs);
  if (!globalResult.ok) {
    debugLog('consume', {
      rawIp: req.ip,
      clientIp,
      clientIpLooksPrivate,
      xff: req.headers['x-forwarded-for'],
      model,
      ipKey,
      globalKey,
      ipRemaining: ipResult.remaining,
      globalRemaining: globalResult.remaining,
      perIpMax: rule.perIpMax,
      globalMax: rule.globalMax,
      note: 'global-reject',
    });
    res.status(429).json({
      success: false,
      code: 'QUOTA_EXCEEDED',
      message:
        `The global daily quota for ${model} is exhausted. ` +
        `Try another model or come back later.`,
    });
    return;
  }

  debugLog('consume', {
    rawIp: req.ip,
    clientIp,
    clientIpLooksPrivate,
    xff: req.headers['x-forwarded-for'],
    model,
    ipKey,
    globalKey,
    ipRemaining: ipResult.remaining,
    globalRemaining: globalResult.remaining,
    perIpMax: rule.perIpMax,
    globalMax: rule.globalMax,
    note: 'admit',
  });

  const quota: QuotaLocals = {
    model,
    remaining: ipResult.remaining,
    resetAt: ipResult.resetAt,
  };
  res.locals.quota = quota;

  next();
}