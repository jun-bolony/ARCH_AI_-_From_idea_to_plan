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
//                           provider-specific baseURL. Groq and any
//                           future OpenAI-compatible upstream share a
//                           single implementation in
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
    // gemini-flash-latest is a stable alias that always resolves to the
    // current recommended Flash model. Using it as the default prevents
    // breakage when Google deprecates a specific version.
    //
    // Note: gemini-3.7-flash was removed because it consistently returned
    // 503 UNAVAILABLE on the free tier, making it unusable in practice.
    defaultModel: 'gemini-flash-latest',
    models: [
      'gemini-flash-latest',
      'gemini-3.8-flash',
      'gemini-3.6-flash',
      'gemini-3.5-flash',
    ],
  },
};

// Returns the provider configuration that supports the given model.
// Throws a typed AIProviderError (MODEL_NOT_FOUND) when the model is
// unknown instead of silently falling back to the default provider
// (which used to cause 404s). The typed code is forwarded by the chat
// controller to the frontend so the user sees a friendly message.
export function getProviderForModel(model: string): ProviderConfig {
  for (const provider of Object.values(providers)) {
    if (provider.models.includes(model)) {
      return provider;
    }
  }

  const availableModels = Object.values(providers)
    .flatMap((provider) => provider.models)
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