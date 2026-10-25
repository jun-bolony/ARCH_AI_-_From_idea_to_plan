// Configuration for supported AI providers.
//
// Providers fall into two SDK families:
//
//   - 'google-native'     : uses @google/genai (the native Gemini SDK).
//                           Required for responseSchema support, which is
//                           what fixes mid-response truncation on long
//                           structured plans. See googleProvider.ts.
//
//   - 'openai-compatible' : uses the OpenAI SDK pointed at a
//                           provider-specific baseURL. Groq, OpenRouter,
//                           and any future OpenAI-compatible upstream
//                           share a single implementation in
//                           openaiCompatibleProvider.ts.

import { AIProviderError } from '../utils/aiError';

export type ProviderSdk = 'google-native' | 'openai-compatible';

export interface ProviderConfig {
  name: string;
  sdk: ProviderSdk;
  baseURL: string;
  apiKeyEnvVar: string;
  defaultModel: string;
  models: string[];
  // v0.15.0: optional extra HTTP headers for upstreams that use them
  // for analytics or attribution (OpenRouter). Undefined for providers
  // that do not need them; the OpenAI SDK client is created without
  // any extra headers in that case.
  defaultHeaders?: Record<string, string>;
  // v0.15.0: optional extra body parameters merged into every request
  // via the OpenAI SDK's `extra_body` passthrough. OpenRouter uses this
  // to send `provider.require_parameters: true`, which forces routing
  // only to endpoints that support the request parameters (specifically
  // `response_format: json_object`). Undefined for providers that do
  // not need it (e.g. Groq).
  extraBodyParams?: Record<string, unknown>;
}

// The model used when a chat request omits the "model" field.
//
// GPT-OSS 120B is chosen as the overall default because it is fast,
// produces valid structured JSON reliably, and has a generous free-tier
// limit on Groq. This value must match one of the entries in the "models"
// array of some provider below; otherwise getProviderForModel would
// reject it.
export const DEFAULT_MODEL = 'openai/gpt-oss-120b';

export const providers: Record<string, ProviderConfig> = {
  groq: {
    name: 'Groq',
    sdk: 'openai-compatible',
    baseURL: 'https://api.groq.com/openai/v1',
    apiKeyEnvVar: 'GROQ_API_KEY',
    defaultModel: 'openai/gpt-oss-120b',
    // Note: qwen/qwen3.6-27b was removed because Groq's API now returns
    // 404 NOT_FOUND for it - the model no longer exists upstream. The
    // frontend AVAILABLE_MODELS list in frontend/src/types/chat.ts must
    // stay in sync with this array.
    models: [
      'openai/gpt-oss-120b',
      'openai/gpt-oss-20b',
      'qwen/qwen3.8-27b',
    ],
  },
  google: {
    name: 'Google Gemini',
    sdk: 'google-native',
    baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/',
    apiKeyEnvVar: 'GOOGLE_API_KEY',
    // gemini-3.8-flash is used as the default Google model. The
    // previous alias gemini-flash-latest was removed from the project
    // because it duplicated gemini-3.8-flash (the alias resolves to the
    // same upstream model) while adding a second independent quota
    // bucket to MODEL_LIMITS. Keeping only the explicit versioned id
    // removes that redundancy and keeps the free-tier accounting
    // simple.
    //
    // Note: gemini-3.7-flash was removed because it consistently
    // returned 503 UNAVAILABLE on the free tier, making it unusable in
    // practice.
    defaultModel: 'gemini-3.8-flash',
    models: [
      'gemini-3.8-flash',
      'gemini-3.6-flash',
      'gemini-3.5-flash',
    ],
  },
  // v0.15.0 / v0.15.1: OpenRouter integration.
  //
  // OpenRouter is an OpenAI-compatible aggregator that exposes dozens of
  // upstream models (including many free ones) behind a single API key
  // and a single base URL. The universal openaiCompatibleProvider.ts
  // handles it with no code changes.
  //
  // The "models" array is intentionally empty: the whitelist of free
  // OpenRouter models is fetched at runtime from OpenRouter's /models
  // endpoint (see services/openrouterModels.ts) and capped at exactly
  // three entries. Static entries in this array would go stale within
  // weeks as OpenRouter adds and removes free models. The dynamic
  // whitelist is exposed to the frontend via GET /api/models/openrouter-free.
  //
  // Any model whose id ends with ":free" is routed here by
  // getProviderForModel below, regardless of whether it appears in the
  // current whitelist. This permissive check exists so that (a) a
  // session that started before a whitelist refresh can still complete,
  // and (b) an upstream whitelist gap on cold start does not prevent
  // requests from succeeding for a model that was cached client-side.
  //
  // `extraBodyParams` forces OpenRouter to route each request only to
  // endpoints that support the parameters we send. Without this, a
  // model served by multiple upstream providers (one JSON-capable,
  // one not) could occasionally be routed to the wrong endpoint,
  // producing an upstream 400 that we cannot distinguish from a
  // genuine sampling failure.
  openrouter: {
    name: 'OpenRouter',
    sdk: 'openai-compatible',
    baseURL: 'https://openrouter.ai/api/v1',
    apiKeyEnvVar: 'OPENROUTER_API_KEY',
    // Documentation only. The actual default for getDefaultModel() is
    // the top-level DEFAULT_MODEL above (a Groq model), so this field
    // is never consulted by the runtime for OpenRouter. It is kept
    // here to satisfy the ProviderConfig interface and to document a
    // sensible baseline for future tooling.
    defaultModel: 'nvidia/nemotron-3-super-120b-a12b:free',
    models: [],
    // Recommended by OpenRouter for attribution / analytics. Optional
    // but included so the project shows up in the OpenRouter dashboard
    // with a recognizable name. The referer falls back to the public
    // deployment URL when FRONTEND_URL is not set at module load time,
    // which only affects the analytics label - never routing or auth.
    defaultHeaders: {
      'HTTP-Referer':
        process.env.FRONTEND_URL ?? 'https://ai-project-architect.vercel.app',
      'X-Title': 'AI-Project-Architect',
    },
    // Force OpenRouter to route only to endpoints that support the
    // parameters we send. See the provider comment above.
    extraBodyParams: {
      provider: { require_parameters: true },
    },
  },
};

// Returns the provider configuration that supports the given model.
// Throws a typed AIProviderError (MODEL_NOT_FOUND) when the model is
// unknown instead of silently falling back to the default provider
// (which used to cause 404s). The typed code is forwarded by the chat
// controller to the frontend so the user sees a friendly message.
//
// v0.15.1: dynamic OpenRouter support. The static iteration below
// covers Groq and Google exhaustively. OpenRouter models are dynamic:
// their ids are only known at runtime from GET /api/models/openrouter-free.
// The OpenRouter free tier uses the ":free" suffix as its canonical
// marker, so any model with that suffix is routed to OpenRouter. This
// check runs only after the static lookup produced no match, so Groq
// and Google models are unaffected.
export function getProviderForModel(model: string): ProviderConfig {
  for (const provider of Object.values(providers)) {
    if (provider.models.includes(model)) {
      return provider;
    }
  }

  if (model.endsWith(':free')) {
    return providers.openrouter;
  }

  const availableModels = Object.values(providers)
    .flatMap((provider) => provider.models)
    .concat('any OpenRouter model with the ":free" suffix (dynamic whitelist)')
    .join(', ');

  throw new AIProviderError(
    'MODEL_NOT_FOUND',
    `Unsupported model: "${model}". Available models: ${availableModels}`,
    { statusCode: 404 }
  );
}

// Returns a provider configuration by its key.
export function getProviderByName(name: string): ProviderConfig {
  return providers[name] ?? providers.google;
}

// Returns the model to use when the request does not specify one.
// GPT-OSS 120B (Groq) is the overall default. See DEFAULT_MODEL above.
export function getDefaultModel(): string {
  return DEFAULT_MODEL;
}