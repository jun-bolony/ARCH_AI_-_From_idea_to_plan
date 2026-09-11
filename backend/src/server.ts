import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import chatRoutes from './routes/chatRoutes';
import { errorHandler } from './middleware/errorHandler';
import { rateLimiter } from './middleware/rateLimiter';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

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