import OpenAI from 'openai';
import type { ProviderConfig } from '../../config/aiProviders';
import { classifyUpstreamError } from '../../utils/aiError';
import type { ChatMessage, StreamChunk, TokenUsage } from '../../types/chat';

// Universal provider for every OpenAI SDK-compatible upstream.
//
// This module replaces the former groqProvider.ts. Groq, OpenRouter,
// and any future OpenAI-compatible provider share a single streaming
// implementation. The only provider-specific inputs are injected via
// the ProviderConfig passed by aiService.ts:
//   - baseURL          (per provider)
//   - apiKeyEnvVar     (per provider)
//   - model id         (already resolved by getProviderForModel)
//   - defaultHeaders   (optional; e.g. OpenRouter attribution headers)
//   - extraBodyParams  (optional; e.g. OpenRouter provider.require_parameters)
//
// The retry policy and the JSON-mode contract are identical across all
// OpenAI-compatible providers because:
//   - They all support response_format: { type: 'json_object' }.
//   - They all surface transient HTTP failures as 429 / 5xx.
//   - Groq in particular surfaces JSON validation failures as
//     "json_validate_failed" (a sampling artefact of small models on
//     long, nested JSON schemas). Retrying is safe for every provider
//     because the hasYielded guard prevents duplication after any
//     token has already been delivered to the client.
//
// maxRetries: 0 is set on the OpenAI SDK client for the same reason as
// in googleProvider.ts: SDK-internal retries would multiply requests
// invisibly with our own retry loop, burning through free-tier quota.
//
// The client is created lazily on first use and cached per provider, so
// a missing key for one provider does not prevent the server from
// starting when another provider is configured.

// Per-provider client cache, keyed by provider name (the registry key
// used in aiProviders.ts). One OpenAI SDK client per upstream.
const clientCache = new Map<string, OpenAI>();

function getClient(config: ProviderConfig): OpenAI {
  const cached = clientCache.get(config.name);
  if (cached) {
    return cached;
  }

  const apiKey = process.env[config.apiKeyEnvVar];
  if (!apiKey) {
    throw new Error(
      `${config.apiKeyEnvVar} is not defined. Add it to backend/.env before starting the server.`
    );
  }

  const client = new OpenAI({
    baseURL: config.baseURL,
    apiKey,
    maxRetries: 0,
    // v0.15.0: provider-specific analytics / attribution headers.
    // Used by OpenRouter for the HTTP-Referer / X-Title pair. Undefined
    // for Groq; passing undefined is a no-op in the OpenAI SDK.
    defaultHeaders: config.defaultHeaders,
  });

  clientCache.set(config.name, client);
  return client;
}

// Retry policy for OpenAI-compatible providers.
//
// Two classes of failures are retried:
//
//   1. HTTP-transient errors (429, 500, 502, 503, 504) - the usual
//      rate-limit / capacity blips.
//
//   2. Native JSON-mode validation failures ("json_validate_failed").
//      Because we request `response_format: { type: 'json_object' }`,
//      the upstream runs a strict syntactic validator on the model
//      output before releasing it. Small models (GPT-OSS 20B in
//      particular) occasionally emit structurally invalid JSON - for
//      example, forgetting the opening brace of the second entry
//      inside the "sections" array - and the provider then rejects
//      the whole response with HTTP 400 / code "json_validate_failed"
//      and never streams a single token to us. This is a sampling
//      artefact of a small model on a long, nested JSON contract, not
//      a prompt bug and not a client bug. A fresh sampling attempt
//      almost always produces valid JSON, so retrying is the correct
//      fix. The previous "single attempt, then hard error" policy
//      surfaced this to the user as an occasional [Chat Error] even
//      though a retry would have succeeded.
//
// The inter-attempt delay is short (2 seconds). Groq completes
// GPT-OSS 20B in ~5s, so a short delay keeps the UX snappy while still
// giving the backend a brief cooling-off window.
const MAX_RETRIES = 2;
const BASE_RETRY_DELAY_MS = 2000;
const RETRYABLE_STATUS_CODES = new Set([429, 500, 502, 503, 504]);

// Returns true when the given error is worth retrying.
//
// Handles the various error shapes OpenAI-compatible providers emit:
//   - OpenAI SDK APIError with a top-level "code" field
//     (e.g. code: "json_validate_failed").
//   - OpenAI SDK APIError with a nested "error" payload carrying the
//     real code / status_code.
//   - Generic errors that only expose the HTTP status on "status".
function isRetryableError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const err = error as Record<string, unknown>;

  // Native JSON-mode validation failure (top-level code).
  if (err.code === 'json_validate_failed') {
    return true;
  }

  // Nested error payload.
  const nested = err.error;
  if (nested && typeof nested === 'object') {
    const nestedErr = nested as Record<string, unknown>;
    if (nestedErr.code === 'json_validate_failed') {
      return true;
    }
    if (nestedErr.status_code === 400) {
      return true;
    }
  }

  // HTTP-transient failures.
  if (
    typeof err.status === 'number' &&
    RETRYABLE_STATUS_CODES.has(err.status)
  ) {
    return true;
  }

  // Message-based fallback for SDK error shapes that only carry the
  // failure description in the message string.
  if (
    typeof err.message === 'string' &&
    err.message.includes('Failed to generate JSON')
  ) {
    return true;
  }

  return false;
}

// Abort-aware sleep. Rejects immediately if the signal is (or becomes)
// aborted, so a client disconnect stops the retry loop before the next
// attempt is fired at the upstream provider.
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

export async function* streamChatCompletion(
  messages: ChatMessage[],
  model: string,
  config: ProviderConfig,
  signal?: AbortSignal
): AsyncGenerator<StreamChunk> {
  const client = getClient(config);

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    if (signal?.aborted) {
      throw new Error('Request aborted');
    }

    // Tracks whether any content has already been yielded to the
    // caller in this attempt. A retry is only safe while this flag is
    // false, because the client would otherwise see a duplicated
    // prefix (the stream is one-way; already-delivered tokens cannot
    // be taken back).
    let hasYielded = false;

    try {
      // Build the request body as a plain object so that
      // provider-specific top-level body fields (e.g. OpenRouter's
      // `provider`) can be merged in. OpenAI SDK v7 does not expose
      // arbitrary extension fields (nor the historical `extra_body`
      // passthrough) in its ChatCompletionCreateParamsBase type, yet
      // OpenRouter accepts provider-specific fields directly in the
      // request body and the SDK serializes that body verbatim at
      // runtime.
      //
      // Provider-specific extras are spread FIRST so that the
      // strongly-typed fields below cannot be accidentally overwritten
      // by a misconfigured extraBodyParams entry. For Groq
      // extraBodyParams is undefined; the spread of an empty object is
      // a no-op and the final payload is byte-for-byte identical to
      // the previous implementation.
      //
      // The cast below is safe: every field required by
      // ChatCompletionCreateParamsStreaming is present in the object,
      // extra fields are ignored by upstreams that do not recognize
      // them, and no `any` is involved (the intermediate `unknown`
      // keeps the assertion explicit and reviewable).
      const requestBody = {
        // v0.15.0: provider-specific extra body parameters merged at
        // the top level. OpenRouter uses this to send
        // `provider.require_parameters: true`, which forces routing
        // only to endpoints that support the request parameters
        // (specifically `response_format: json_object`).
        ...(config.extraBodyParams ?? {}),
        model,
        messages,
        stream: true,
        temperature: 0.7,
        // Prevent mid-response truncation on long structured answers.
        // 8192 is well within every supported model's output limit.
        max_tokens: 8192,
        // Native JSON mode. Forces the model to emit a single valid
        // JSON object and lets the provider optimize inference for
        // structured output. This is the primary mitigation for the
        // GPT-OSS 20B truncation bug (plans that stopped at the very
        // end, inside Risks, after ~5 seconds of generation). The
        // contract still allows Mode 2 ("answer") to carry arbitrary
        // Markdown inside the "text" field - only the JSON wrapper
        // is enforced, the payload remains untouched.
        //
        // Note: because this mode makes the provider validate the
        // full response before streaming, an invalid generation
        // surfaces as an APIError with code "json_validate_failed" -
        // which isRetryableError() above treats as a retryable
        // condition.
        response_format: { type: 'json_object' },
        // Ask the upstream to include a usage summary in the final
        // SSE chunk. This is standard OpenAI API behavior and every
        // supported OpenAI-compatible provider (currently Groq and
        // OpenRouter) honors it. The final chunk carries an empty
        // "choices" array and a populated "usage" object. Stage 9
        // uses this to display per-response token accounting.
        stream_options: { include_usage: true },
      };

      const stream = await client.chat.completions.create(
        requestBody as unknown as OpenAI.Chat.Completions.ChatCompletionCreateParamsStreaming,
        { signal }
      );

      // Token accounting from the final stream chunk. We keep the
      // latest snapshot (there is only one, on the terminal chunk)
      // and emit it once, after the last content chunk.
      let lastUsage: TokenUsage | undefined;

      for await (const chunk of stream) {
        if (signal?.aborted) {
          break;
        }
        // Only delta.content is forwarded. Any reasoning content that
        // a provider might emit in a separate delta field is
        // intentionally ignored here, matching the <think>-block
        // stripping applied by stripThinkBlocks in aiService.ts for
        // models that inline their reasoning.
        const content = chunk.choices[0]?.delta?.content || '';
        if (content) {
          hasYielded = true;
          yield { type: 'content', text: content };
        }
        if (chunk.usage) {
          lastUsage = {
            promptTokens: chunk.usage.prompt_tokens,
            completionTokens: chunk.usage.completion_tokens,
            totalTokens: chunk.usage.total_tokens,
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

      // Do not retry once we have already streamed content to the
      // client: a second attempt would duplicate the prefix. This
      // situation is very unlikely for "json_validate_failed" (the
      // provider validates the full response before releasing any
      // token), but the guard keeps the retry semantics safe in all
      // cases.
      const canRetry =
        !hasYielded && isRetryableError(error) && attempt < MAX_RETRIES;
      if (!canRetry) {
        // Classify the terminal failure so the chat controller can
        // forward a stable machine-readable code instead of a raw
        // upstream string. Retry policy above is unchanged.
        throw classifyUpstreamError(error, config.name);
      }

      await sleep(BASE_RETRY_DELAY_MS, signal);
    }
  }
}