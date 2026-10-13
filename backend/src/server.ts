import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import chatRoutes from './routes/chatRoutes';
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
import { MODEL_LIMITS } from './config/rateLimits';
import { getRemaining } from './utils/quotaStore';

const app = express();
const PORT = process.env.PORT || 3000;

// Trust the first hop (Render's reverse proxy) so req.ip reflects the
// real client IP. Without this all requests would be attributed to the
// proxy address and every rate limiter would operate on a single shared
// bucket.
app.set('trust proxy', 1);

// Validate that at least one AI provider key is present.
const hasGoogleKey = Boolean(process.env.GOOGLE_API_KEY);
const hasGroqKey = Boolean(process.env.GROQ_API_KEY);

if (!hasGoogleKey && !hasGroqKey) {
  throw new Error(
    'At least one AI provider API key must be defined: GOOGLE_API_KEY or GROQ_API_KEY.'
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

// v0.13.0: read-only quota snapshot for the requesting IP.
//
// Registered immediately after /api/health and before express.json()
// for the same reasons: the route is a cheap GET that does not need a
// body, and it must never be pushed into 429 by a burst of chat
// traffic. It is deliberately NOT wrapped in any rate limiter: it is
// a read-only, low-cost probe that the UI calls on mount and (via the
// SSE quota payload) does not even need to call after every response.
//
// The response carries the per-model rules and the caller's remaining
// per-IP counts. Global per-model counters are intentionally not
// exposed: they are an internal safety net, not the user's quota.
app.get('/api/quota', (req, res) => {
  try {
    const ip = req.ip ?? 'unknown';
    const remaining: Record<string, number> = {};

    for (const [model, rule] of Object.entries(MODEL_LIMITS)) {
      remaining[model] = getRemaining(`ip:${ip}:${model}`, rule.perIpMax);
    }

    res.status(200).json({
      success: true,
      data: {
        limits: MODEL_LIMITS,
        remaining,
      },
    });
  } catch {
    // Mirrors the /api/health policy: a probe failure must not crash
    // the process. An empty snapshot is returned instead of an error.
    res.status(200).json({
      success: true,
      data: {
        limits: {},
        remaining: {},
      },
    });
  }
});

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
});