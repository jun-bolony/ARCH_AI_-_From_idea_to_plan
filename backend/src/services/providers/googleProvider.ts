import OpenAI from 'openai';
import { getProviderByName } from '../../config/aiProviders';
import type { ChatMessage } from '../../types/chat';

const config = getProviderByName('google');
const apiKey = process.env[config.apiKeyEnvVar];

if (!apiKey) {
  throw new Error(
    `${config.apiKeyEnvVar} is not defined. Add it to backend/.env before starting the server.`
  );
}

// Google Gemini OpenAI-compatible endpoint.
const client = new OpenAI({
  baseURL: config.baseURL,
  apiKey,
});

// Retry policy for transient upstream failures.
// Google's free tier frequently returns 503 UNAVAILABLE ("high demand")
// and occasional 429s; both are safe to retry with exponential backoff.
// Non-retryable errors (400, 401, 403, 404) fail fast so that deprecated
// or invalid models are reported immediately to the client.
const MAX_RETRIES = 3;
const BASE_RETRY_DELAY_MS = 1000;
const RETRYABLE_STATUS_CODES = new Set([429, 500, 502, 503, 504]);

function isRetryableError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }

  const status = (error as { status?: unknown }).status;
  if (typeof status === 'number' && RETRYABLE_STATUS_CODES.has(status)) {
    return true;
  }

  // Fallback: some SDK errors only carry the HTTP status inside the message.
  return Array.from(RETRYABLE_STATUS_CODES).some((code) =>
    error.message.includes(`${code}`)
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function* streamChatCompletion(
  messages: ChatMessage[],
  model: string = config.defaultModel
): AsyncGenerator<string> {
  let stream;
  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      stream = await client.chat.completions.create({
        model,
        messages,
        stream: true,
        temperature: 0.7,
        // Prevent mid-response truncation on long structured answers.
        // 8192 is well within every supported model's output limit.
        max_tokens: 8192,
      });
      break;
    } catch (error) {
      lastError =
        error instanceof Error ? error : new Error('Unknown AI service error');

      const canRetry = isRetryableError(error) && attempt < MAX_RETRIES;
      if (!canRetry) {
        throw new Error(`Google AI service error: ${lastError.message}`);
      }

      const delay = BASE_RETRY_DELAY_MS * 2 ** attempt;
      await sleep(delay);
    }
  }

  if (!stream) {
    throw new Error(
      `Google AI service error: ${lastError?.message ?? 'Unknown error'}`
    );
  }

  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content || '';
    if (content) yield content;
  }
}