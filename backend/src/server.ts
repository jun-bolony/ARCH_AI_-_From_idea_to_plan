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

app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json({ limit: '1mb' }));
app.use(rateLimiter);

// Health check for Cron-Job.org
app.get('/api/health', (_req, res) => {
  res.type('text/plain').send('ok');
});

app.use('/api/chat', chatRoutes);

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`AI-Project-Architect backend running on port ${PORT}`);
});