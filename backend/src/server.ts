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

app.use(express.json({ limit: '1mb' }));

// Strict per-IP chain for the chat endpoint (v0.12.3).
//
// Order matters: burst -> sustained -> daily -> global.
// The global limiter is last on purpose because its bucket is shared
// across all IPs and should only be touched by genuine traffic that has
// already passed the cheaper per-IP checks.
//
// All four limiters are no-ops in development unless RATE_LIMIT_STRICT=true.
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
  burstLimiter,
  sustainedLimiter,
  dailyLimiter,
  globalLimiter,
);

app.use('/api/chat', chatRoutes);

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`AI-Project-Architect backend running on port ${PORT}`);
});