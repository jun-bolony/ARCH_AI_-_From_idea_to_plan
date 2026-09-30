import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import chatRoutes from './routes/chatRoutes';
import { errorHandler } from './middleware/errorHandler';
import { rateLimiter } from './middleware/rateLimiter';

const app = express();
const PORT = process.env.PORT || 3000;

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
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));

// Health check for Cron-Job.org and for the useBackendHealth hook.
//
// Registered AFTER helmet() and cors() so the response always carries
// the cross-origin headers, but BEFORE express.json() and the rate
// limiter so that:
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
app.use(rateLimiter);

app.use('/api/chat', chatRoutes);

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`AI-Project-Architect backend running on port ${PORT}`);
});