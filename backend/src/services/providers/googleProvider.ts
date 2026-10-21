import { GoogleGenAI, Type } from '@google/genai';
import { getProviderByName } from '../../config/aiProviders';
import { classifyUpstreamError } from '../../utils/aiError';
import type { ChatMessage, StreamChunk, TokenUsage } from '../../types/chat';

const config = getProviderByName('google');
const apiKey = process.env[config.apiKeyEnvVar];

if (!apiKey) {
  throw new Error(
    `${config.apiKeyEnvVar} is not defined. Add it to backend/.env before starting the server.`
  );
}

// Native Google GenAI SDK client.
//
// We moved away from the OpenAI-compatible endpoint
// (generativelanguage.googleapis.com/v1beta/openai/) because that proxy
// layer does not forward the forced JSON schema to Gemini's native
// sampler. As a result, Gemini models kept truncating long structured
// plans mid-response even with response_format: { type: 'json_object' }.
//
// The native SDK exposes responseSchema, which constrains token sampling
// at the model level: Gemini physically cannot emit a token that would
// break the declared schema, and it cannot stop before the JSON object
// is complete. This is the definitive fix for the truncation bug.
const ai = new GoogleGenAI({ apiKey });

// Retry policy for transient upstream failures.
//
// Google's free tier frequently returns 503 UNAVAILABLE ("high demand")
// and occasional 429s; a single retry is still worth doing to absorb
// short-lived blips without forcing the user to resubmit manually.
//
// The delay is intentionally long (10 seconds). Google's cooldown for
// overloaded models is typically in the 5-15 second range, so retrying
// after 1-2 seconds (as in earlier versions) only generates additional
// 503s that consume the daily quota without producing a useful response.
// Fail fast on non-retryable errors (400, 401, 403, 404) so deprecated
// or invalid models are reported to the client right away.
const MAX_RETRIES = 1;
const BASE_RETRY_DELAY_MS = 10000;

// Returns true when the error is worth a single retry.
//
// The native SDK surfaces HTTP failures as objects with a numeric
// "status" field (e.g. 429, 500, 503). Non-retryable errors (400, 401,
// 403, 404) fail fast so the client sees the real reason immediately.
function isRetryableError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const status = (error as { status?: unknown }).status;
  if (typeof status !== 'number') {
    return false;
  }
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

// Abort-aware sleep. Rejects immediately if the signal is (or becomes)
// aborted, so a client disconnect stops the retry loop before the next
// attempt is fired at Google.
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Request aborted'));
      return;
    }

    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', handleAbort);
      resolve();
    }, ms);

    function handleAbort() {
      clearTimeout(timer);
      reject(new Error('Request aborted'));
    }

    signal?.addEventListener('abort', handleAbort, { once: true });
  });
}

// Converts the OpenAI-style ChatMessage[] into the native Gemini
// Content[] format. The system prompt is extracted separately because
// Gemini expects it via systemInstruction, not as a regular turn.
function toGeminiContents(messages: ChatMessage[]): {
  systemInstruction: string | undefined;
  contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>;
} {
  let systemInstruction: string | undefined;
  const contents: Array<{
    role: 'user' | 'model';
    parts: Array<{ text: string }>;
  }> = [];

  for (const message of messages) {
    const role = message.role;
    const content = typeof message.content === 'string' ? message.content : '';

    if (role === 'system') {
      // Gemini supports a single system instruction; concatenate
      // multiple system messages defensively (there should be exactly
      // one in this project, but the concatenation keeps the function
      // safe for future multi-system-prompt flows).
      systemInstruction = systemInstruction
        ? `${systemInstruction}\n\n${content}`
        : content;
      continue;
    }

    contents.push({
      role: role === 'assistant' ? 'model' : 'user',
      parts: [{ text: content }],
    });
  }

  return { systemInstruction, contents };
}

// Response schema for the discriminated union (plan | answer).
//
// Gemini's responseSchema supports a subset of OpenAPI 3.0. It does NOT
// support oneOf/anyOf/discriminated unions directly, so we declare a
// single flat object that carries every field of both variants.
//
// CRITICAL: every top-level field is listed in "required", including
// fields that are irrelevant to the chosen kind. This forces the
// sampler to walk through the entire structure and prevents two failure
// modes that were observed in practice:
//
//   1. Early completion. With only "kind" required, Gemini considered
//      the object finished as soon as it emitted "summary", and the
//      structured plan stopped mid-way (no stack, no risks).
//
//   2. Reasoning leakage into "text". When "text" was optional, and the
//      model needed a place to think out loud (JSON mode blocks a
//      dedicated reasoning channel), it opened the "text" field and
//      wrote English commentary about whether it should fill it. Making
//      "text" required with an explicit "empty string when kind is plan"
//      instruction removes that temptation.
//
// Each "description" tells the sampler exactly what to emit for the
// non-applicable case (empty array or empty string). The frontend
// parser (parseProjectResponse) dispatches strictly by "kind", so the
// placeholder values for the other mode are simply ignored.
const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    kind: {
      type: Type.STRING,
      enum: ['plan', 'answer'],
      description:
        'Discriminator: "plan" for a structured development plan, "answer" for a free-form Markdown reply.',
    },
    // ---- plan fields ----
    // AI-generated, user-language plan title. Rendered as the header of
    // the plan card in the feed, so it must be short, specific, and
    // never a generic placeholder.
    title: {
      type: Type.STRING,
      description:
        'Short, specific plan title in 2-6 words, written in the same language as the user most recent message. Shown as the card header. Never use generic phrases like "Development Plan", "Project Plan", or "Software Project". Must be an empty string when kind is "answer".',
    },
    summary: {
      type: Type.ARRAY,
      description:
        'Array of 3-6 short bullet strings describing the project. When kind is "answer", return an empty array [].',
      items: { type: Type.STRING },
    },
    stack: {
      type: Type.ARRAY,
      description:
        'Array of stack areas (3-6 entries). When kind is "answer", return an empty array [].',
      items: {
        type: Type.OBJECT,
        properties: {
          area: { type: Type.STRING },
          options: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                note: { type: Type.STRING },
              },
              required: ['name', 'note'],
            },
          },
        },
        required: ['area', 'options'],
      },
    },
    sections: {
      type: Type.ARRAY,
      description:
        'Array of 0-2 dynamic content blocks. Return an empty array [] when no extra section adds value or when kind is "answer".',
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          type: {
            type: Type.STRING,
            enum: ['table', 'list'],
          },
          columns: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          rows: {
            type: Type.ARRAY,
            items: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                description: { type: Type.STRING },
              },
              required: ['title'],
            },
          },
        },
        required: ['title', 'type'],
      },
    },
    risks: {
      type: Type.ARRAY,
      description:
        'Array of 1-4 risks. When kind is "answer", return an empty array [].',
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          severity: {
            type: Type.STRING,
            enum: ['low', 'medium', 'high'],
          },
        },
        required: ['title'],
      },
    },
    // ---- answer field ----
    text: {
      type: Type.STRING,
      description:
        'Full Markdown-formatted reply. Use ONLY when kind is "answer". When kind is "plan", return an empty string "".',
    },
  },
  // Every top-level field is required so the sampler must walk through
  // the whole structure before terminating. Non-applicable fields are
  // filled with the documented placeholder values (empty array or empty
  // string). The frontend dispatches by "kind" and ignores them.
  required: ['kind', 'title', 'summary', 'stack', 'sections', 'risks', 'text'],
} as const;

export async function* streamChatCompletion(
  messages: ChatMessage[],
  model: string = config.defaultModel,
  signal?: AbortSignal
): AsyncGenerator<StreamChunk> {
  const { systemInstruction, contents } = toGeminiContents(messages);

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    if (signal?.aborted) {
      throw new Error('Request aborted');
    }

    // Tracks whether any content has already been yielded to the
    // caller in this attempt. A retry is only safe while this flag is
    // false, because the client would otherwise see a duplicated
    // prefix (the stream is one-way; already-delivered tokens cannot
    // be taken back). This mirrors the same guard in the
    // OpenAI-compatible provider.
    let hasYielded = false;

    try {
      const response = await ai.models.generateContentStream({
        model,
        contents,
        config: {
          systemInstruction,
          temperature: 0.7,
          // Prevent mid-response truncation on long structured answers.
          maxOutputTokens: 8192,
          // Native structured output: Gemini's sampler is constrained
          // by this schema at the token level. This is the fix for the
          // truncation bug that the OpenAI-compatible proxy could not
          // solve.
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
        },
      });

      // The native SDK attaches usageMetadata to the stream chunks
      // with cumulative counters. We keep the latest snapshot and
      // emit it once, after the last content chunk, as a dedicated
      // "usage" chunk.
      let lastUsage: TokenUsage | undefined;

      for await (const chunk of response) {
        if (signal?.aborted) {
          break;
        }
        const text = chunk.text;
        if (text) {
          hasYielded = true;
          yield { type: 'content', text };
        }
        const usage = chunk.usageMetadata;
        if (usage) {
          lastUsage = {
            promptTokens: usage.promptTokenCount ?? 0,
            completionTokens: usage.candidatesTokenCount ?? 0,
            totalTokens: usage.totalTokenCount ?? 0,
          };
        }
      }

      // Never emit usage after an abort: the client has already
      // stopped listening and the counters would be meaningless.
      if (lastUsage && !signal?.aborted) {
        yield { type: 'usage', usage: lastUsage };
      }

      // Stream finished cleanly; leave the retry loop.
      return;
    } catch (error) {
      // A client-triggered abort surfaces here as a stream error.
      // Treat it as a clean shutdown, not as a service failure.
      if (signal?.aborted) {
        return;
      }

      const canRetry =
        !hasYielded && isRetryableError(error) && attempt < MAX_RETRIES;
      if (!canRetry) {
        // Classify the terminal failure so the chat controller can
        // forward a stable machine-readable code (RATE_LIMITED,
        // INVALID_API_KEY, MODEL_NOT_FOUND, ...) instead of a raw
        // upstream string. Retry policy above is unchanged.
        throw classifyUpstreamError(error, 'Google');
      }

      await sleep(BASE_RETRY_DELAY_MS, signal);
    }
  }
}