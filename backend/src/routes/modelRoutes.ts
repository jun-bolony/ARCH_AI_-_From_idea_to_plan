// backend/src/routes/modelRoutes.ts
//
// v0.15.1: public model-discovery endpoint.
//
// Exposes the current OpenRouter free-model whitelist to the frontend
// so the model selector can be populated dynamically. The route is a
// cheap GET, deliberately not rate-limited (it never touches an AI
// provider and never consumes quota), and is safe to call on every
// page mount.

import { Router } from 'express';
import { getOpenRouterFreeModels } from '../services/openrouterModels';

const router = Router();

// GET /api/models/openrouter-free
//
// Returns { success: true, data: OpenRouterFreeModel[] } with exactly
// MAX_FREE_MODELS entries. The service is designed to never throw
// (falling back to a hardcoded list on API failure), but this handler
// is additionally guarded so that any unexpected error still produces
// a 200 with an empty array rather than a 500. The frontend treats an
// empty array as "no dynamic models available" and falls back to the
// static Groq/Google list.
router.get('/openrouter-free', async (_req, res) => {
  try {
    const models = await getOpenRouterFreeModels();
    res.status(200).json({ success: true, data: models });
  } catch (err) {
    console.error(
      '[OpenRouter] /api/models/openrouter-free handler failed:',
      err,
    );
    res.status(200).json({ success: true, data: [] });
  }
});

export default router;