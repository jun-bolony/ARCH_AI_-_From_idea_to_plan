import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import chatRoutes from './routes/chatRoutes';
import modelRoutes from './routes/modelRoutes';
import { errorHandler } from './middleware/errorHandler';
import {
  burstLimiter,
  sustainedLimiter,
  dailyLimiter,
  globalLimiter,
} from './middleware/rateLimiter';
import {
  modelQuotaPeek,
  modelQuotaConsume,
} from './middleware/modelQuotaLimiter';
import {
  MODEL_LIMITS,
  getModelLimitRule,
  type ModelLimitRule,
} from './config/rateLimits';
import { getRemaining } from './utils/quotaStore';
import { getClientIp } from './utils/clientIp';
import {
  getOpenRouterFreeModels,
  getCachedOpenRouterFreeModels,
} from './services/openrouterModels';

const app = express();
const PORT = process.env.PORT || 3000;

// Trust the reverse-proxy chain up to the real client IP.
//
// v0.15.3: raised from 1 to 2. The production deployment on Render is
// fronted by a Cloudflare edge, so the request path is:
//
//   client -> Cloudflare edge -> Render edge -> this process
//
// With `trust proxy: 1` only the Render edge is trusted, and req.ip
// resolves to a Render-internal 10.x.x.x address that changes between
// requests. That value was visible in the quota diagnostic logs and
// defeated per-IP accounting for every rate limiter on the backend
// (model quota, burst, sustained, daily, global).
//
// With `trust proxy: 2` both proxy layers are trusted, and req.ip
// resolves to the real client address (the first entry of the
// X-Forwarded-For header), which is stable across requests from the
// same user. If the deployment shape ever changes (a third proxy layer
// is added or Cloudflare is removed), update this value together with
// TRUSTED_PROXY_HOPS in utils/clientIp.ts so that both the quota
// middleware and the general limiters stay in sync.
//
// The helper getClientIp() in utils/clientIp.ts applies the same
// depth-based resolution directly against the X-Forwarded-For header,
// which means quota enforcement does not depend on `trust proxy`
// being configured correctly. `trust proxy: 2` here additionally fixes
// the general limiters (which use req.ip through express-rate-limit)
// and makes req.ip available to any future code that expects the real
// client address.
app.set('trust proxy', 2);

// Validate that at least one AI provider key is present.
//
// v0.15.0: OpenRouter was added as a third independent provider, so
// any one of the three keys is sufficient to boot the server.
const hasGoogleKey = Boolean(process.env.GOOGLE_API_KEY);
const hasGroqKey = Boolean(process.env.GROQ_API_KEY);
const hasOpenRouterKey = Boolean(process.env.OPENROUTER_API_KEY);

if (!hasGoogleKey && !hasGroqKey && !hasOpenRouterKey) {
  throw new Error(
    'At least one AI provider API key must be defined: GOOGLE_API_KEY, GROQ_API_KEY, or OPENROUTER_API_KEY.'
  );
}

// Security and cross-origin headers are applied before the health route
// so that the health response also carries the CORS headers. Without
// this ordering the browser blocks the response to a cross-origin
// fetch (the dev frontend at http://localhost:5173 fetching
// http://localhost:3000/api/health directly), which makes the
// useBackendHealth hook loop forever and the WakeUpScreen never
// dismiss.
//
// helmet() does not alter the response status code, so it is safe to
// run above /api/health. cors() only adds headers, it does not reject
// requests by itself, so it is also safe to run above /api/health.
//
// exposedHeaders: ['Retry-After'] makes the cooldown window visible to
// JavaScript on cross-origin 429 responses (Vercel -> Render in prod).
// Without it the browser hides the header, api.ts falls back to a
// generic "Too many requests" message, and the user cannot tell how
// long to wait. Same-origin dev traffic via the Vite proxy is
// unaffected either way.
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
  exposedHeaders: ['Retry-After'],
}));

// Health check for Cron-Job.org and for the useBackendHealth hook.
//
// Registered AFTER helmet() and cors() so the response always carries
// the cross-origin headers, but BEFORE express.json() and all rate
// limiters so that:
//   - a burst of /api/chat traffic from the same IP cannot push the
//     health probe into a 429 (the external "alarm clock" would then
//     consider the backend down and could disable itself, letting
//     Render's free-tier instance fall asleep);
//   - no JSON body parsing is done for a GET request that has no body.
//
// The handler itself is wrapped in try/catch and explicitly sets
// status 200 so that as long as the Node.js process is alive this
// route answers successfully.
app.get('/api/health', (_req, res) => {
  try {
    res.status(200).type('text/plain').send('ok');
  } catch {
    // The response stream is already committed or the socket was
    // closed mid-flight. There is nothing actionable left to do, but
    // the process must not crash on a health probe.
  }
});

// v0.13.0: read-only quota snapshot for the requesting client.
//
// Registered immediately after /api/health and before express.json()
// for the same reasons: the route is a cheap GET that does not need a
// body, and it must never be pushed into 429 by a burst of chat
// traffic. It is deliberately NOT wrapped in any rate limiter: it is
// a read-only, low-cost probe that the UI calls on mount and (via the
// SSE quota payload) does not even need to call after every response.
//
// v0.15.1: the response is extended to include the current dynamic
// OpenRouter free-model whitelist. For every model in MODEL_LIMITS AND
// every model in the current OpenRouter whitelist (or fallback list on
// cold start), the caller's per-IP remaining count and the applicable
// quota rule are reported. This lets the frontend ModelQuotaBadge
// display the correct "N / M" for OpenRouter models without any
// provider-specific UI code: the badge simply reads from /api/quota as
// it already does for Gemini and Groq.
//
// v0.15.3: per-IP keys are now built from getClientIp(req) instead of
// req.ip. modelQuotaPeek and modelQuotaConsume in
// middleware/modelQuotaLimiter.ts use the same helper, so the remaining
// counts reported by this endpoint exactly match the counters that the
// quota middleware checks and increments. Without this change the
// badge could report a fresh "N / M" even after the backend had already
// blocked the model, because the two code paths used different keys.
app.get('/api/quota', (req, res) => {
  try {
    const clientIp = getClientIp(req);
    const limits: Record<string, ModelLimitRule> = { ...MODEL_LIMITS };
    const remaining: Record<string, number> = {};

    // Static models (Groq + Gemini).
    for (const [model, rule] of Object.entries(limits)) {
      remaining[model] = getRemaining(
        `ip:${clientIp}:${model}`,
        rule.perIpMax,
      );
    }

    // Dynamic OpenRouter models. The cached whitelist is always
    // available: getCachedOpenRouterFreeModels() returns the fallback
    // list when the async fetch has not yet completed, so this
    // endpoint never races with startup. If a model already has an
    // exact MODEL_LIMITS entry (which cannot currently happen for
    // :free models but is defended against here), the exact entry
    // wins.
    for (const model of getCachedOpenRouterFreeModels()) {
      if (limits[model.id]) {
        continue;
      }
      const rule = getModelLimitRule(model.id);
      limits[model.id] = rule;
      remaining[model.id] = getRemaining(
        `ip:${clientIp}:${model.id}`,
        rule.perIpMax,
      );
    }

    res.status(200).json({
      success: true,
      data: { limits, remaining },
    });
  } catch {
    // Mirrors the /api/health policy: a probe failure must not crash
    // the process. An empty snapshot is returned instead of an error.
    res.status(200).json({
      success: true,
      data: { limits: {}, remaining: {} },
    });
  }
});

// v0.15.1: dynamic model discovery endpoint.
//
// Returns the current OpenRouter free-model whitelist (capped at three
// entries). Mounted next to /api/health and /api/quota, before
// express.json() and before any rate limiter, for the same reasons:
// it is a cheap GET that never touches an AI provider and must not be
// pushed into 429 by a burst of chat traffic. The frontend calls it
// once on page mount.
app.use('/api/models', modelRoutes);

app.use(express.json({ limit: '1mb' }));

// Strict chain for the chat endpoint.
//
// v0.13.1: the order was changed so that model-quota exhaustion takes
// priority over the burst limiter. The chain is now:
//
//   modelQuotaPeek -> burst -> sustained -> daily -> global -> modelQuotaConsume
//
// Why this order:
//   - modelQuotaPeek is read-only. If the requested model is already
//     exhausted for this IP (or globally), the request is rejected
//     immediately, before burst has a chance to fire. The user sees
//     the model-quota message ("your daily request limit for this
//     model") even when they are also inside a burst window.
//   - burst / sustained / daily / global protect against abuse and
//     distributed bursts, exactly as before.
//   - modelQuotaConsume is the only mutating phase. It runs last, so
//     a request rejected by any earlier limiter never burns model
//     quota. It also sets res.locals.quota for the SSE payload.
//
// All four general limiters are no-ops in development unless
// RATE_LIMIT_STRICT=true. Both model-quota phases are always active:
// they are the direct analogue of the upstream free-tier quota, and
// they should behave identically in dev and prod so that the quota
// badge in the UI matches reality during local development.
//
// v0.15.3: with `trust proxy: 2` set above, req.ip inside the general
// limiters now resolves to the real client address, so burst /
// sustained / daily / global enforce per-client rather than per-Render-
// edge. The model-quota middleware is unaffected by this change: it
// resolves the client IP through getClientIp(req) directly and was
// already correct after the v0.15.3 patch in modelQuotaLimiter.ts.
//
// NOTE: The 2-second min-interval middleware was removed in v0.12.3.
// It rejected the second request of a Compare pair (Promise.all fires
// both fetches within milliseconds of each other from the same tab and
// the same IP), which left only one side of the pair alive and made
// groupIntoRows render it as a single message. Its protective role is
// already covered by burstLimiter (3 requests / 10s), which does not
// penalize legitimate parallel compare requests.
app.use(
  '/api/chat',
  modelQuotaPeek,
  burstLimiter,
  sustainedLimiter,
  dailyLimiter,
  globalLimiter,
  modelQuotaConsume,
);

app.use('/api/chat', chatRoutes);

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`AI-Project-Architect backend running on port ${PORT}`);

  // v0.15.1: warm the OpenRouter free-model whitelist cache on startup
  // so that GET /api/quota and GET /api/models/openrouter-free return
  // the live list (rather than the fallback) as soon as possible after
  // a cold start. Errors are logged and swallowed: the service falls
  // back to FALLBACK_MODELS on any failure, so a transient upstream
  // hiccup never blocks startup.
  void getOpenRouterFreeModels().catch((err) => {
    console.error('[OpenRouter] Startup whitelist fetch failed:', err);
  });
});