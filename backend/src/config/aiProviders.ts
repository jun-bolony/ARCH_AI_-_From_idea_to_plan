// Configuration for supported AI providers.
// Each provider uses an OpenAI-compatible endpoint.

export interface ProviderConfig {
  name: string;
  baseURL: string;
  apiKeyEnvVar: string;
  defaultModel: string;
  models: string[];
}

export const providers: Record<string, ProviderConfig> = {
  google: {
    name: 'Google Gemini',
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
  groq: {
    name: 'Groq',
    baseURL: 'https://api.groq.com/openai/v1',
    apiKeyEnvVar: 'GROQ_API_KEY',
    defaultModel: 'openai/gpt-oss-120b',
    models: [
      'openai/gpt-oss-120b',
      'openai/gpt-oss-20b',
      'qwen/qwen3.8-27b',
      'qwen/qwen3.6-27b',
    ],
  },
};

// Returns the provider configuration that supports the given model.
// Throws a descriptive error when the model is unknown instead of
// silently falling back to the default provider (which caused 404s).
export function getProviderForModel(model: string): ProviderConfig {
  for (const provider of Object.values(providers)) {
    if (provider.models.includes(model)) {
      return provider;
    }
  }

  const availableModels = Object.values(providers)
    .flatMap((provider) => provider.models)
    .join(', ');

  throw new Error(
    `Unsupported model: "${model}". Available models: ${availableModels}`
  );
}

// Returns a provider configuration by its key.
export function getProviderByName(name: string): ProviderConfig {
  return providers[name] ?? providers.google;
}

// Returns the default model for the first available provider.
export function getDefaultModel(): string {
  return providers.google.defaultModel;
}