// Classifies raw upstream provider errors into a small, stable taxonomy
// that the chat controller forwards to the client and the frontend maps
// to user-facing messages.
//
// This module is intentionally free of provider-SDK imports: it only
// inspects the shape of the error objects that @google/genai and the
// OpenAI SDK surface (status / response.status / error.status_code /
// headers['retry-after']), so it can serve both provider families from
// one place.

export type AIErrorCode =
  | 'RATE_LIMITED'
  | 'QUOTA_EXCEEDED'
  | 'INVALID_API_KEY'
  | 'MODEL_NOT_FOUND'
  | 'UPSTREAM_UNAVAILABLE'
  | 'INVALID_JSON'
  | 'BAD_REQUEST'
  | 'UNKNOWN';

// Typed error for any failure that originates from an upstream AI
// provider (or from our own provider-registry validation). The chat
// controller reads .code / .retryAfterSec and forwards them to the
// client via the SSE error payload.
export class AIProviderError extends Error {
  readonly code: AIErrorCode;
  readonly statusCode?: number;
  readonly retryAfterSec?: number;

  constructor(
    code: AIErrorCode,
    message: string,
    opts: { statusCode?: number; retryAfterSec?: number; cause?: unknown } = {}
  ) {
    super(message);
    this.name = 'AIProviderError';
    this.code = code;
    this.statusCode = opts.statusCode;
    this.retryAfterSec = opts.retryAfterSec;
    if (opts.cause !== undefined) {
      (this as { cause?: unknown }).cause = opts.cause;
    }
  }
}

// Maps a raw provider SDK error into the AIProviderError taxonomy.
// Never throws; unrecognized shapes fall back to UNKNOWN.
export function classifyUpstreamError(
  err: unknown,
  providerName: string
): AIProviderError {
  const anyErr = err as {
    status?: number;
    response?: { status?: number; headers?: Record<string, string> };
    error?: { status_code?: number; code?: string };
    headers?: Record<string, string>;
    message?: string;
  } | null;

  const status =
    anyErr?.status ??
    anyErr?.response?.status ??
    anyErr?.error?.status_code ??
    undefined;

  const retryAfterRaw =
    anyErr?.response?.headers?.['retry-after'] ??
    anyErr?.headers?.['retry-after'] ??
    undefined;

  let retryAfterSec: number | undefined;
  if (typeof retryAfterRaw === 'string' && retryAfterRaw.length > 0) {
    const n = Number(retryAfterRaw);
    if (Number.isFinite(n) && n >= 0) {
      retryAfterSec = n;
    }
  }

  const message =
    anyErr && typeof anyErr.message === 'string' && anyErr.message.length > 0
      ? anyErr.message
      : String(err);
  const wrapped = `${providerName} AI service error: ${message}`;

  // Native JSON-mode validation failure (Groq and other OpenAI-compatible
  // providers surface this as code "json_validate_failed"; some SDK
  // shapes only carry the failure description in the message string).
  if (
    anyErr?.error?.code === 'json_validate_failed' ||
    message.includes('Failed to generate JSON')
  ) {
    return new AIProviderError('INVALID_JSON', wrapped, {
      statusCode: 400,
      cause: err,
    });
  }

  switch (status) {
    case 400:
      return new AIProviderError('BAD_REQUEST', wrapped, {
        statusCode: 400,
        cause: err,
      });
    case 401:
    case 403:
      return new AIProviderError('INVALID_API_KEY', wrapped, {
        statusCode: status,
        cause: err,
      });
    case 404:
      return new AIProviderError('MODEL_NOT_FOUND', wrapped, {
        statusCode: 404,
        cause: err,
      });
    case 429: {
      // Distinguish short-term rate limiting from daily-quota
      // exhaustion by the Retry-After hint. Anything >= 60s is treated
      // as "come back later (or switch model)", everything shorter is
      // "wait a moment". The two UX paths need different messages, so
      // they get different codes.
      const code: AIErrorCode =
        retryAfterSec !== undefined && retryAfterSec >= 60
          ? 'QUOTA_EXCEEDED'
          : 'RATE_LIMITED';
      return new AIProviderError(code, wrapped, {
        statusCode: 429,
        retryAfterSec,
        cause: err,
      });
    }
    case 500:
    case 502:
    case 503:
    case 504:
      return new AIProviderError('UPSTREAM_UNAVAILABLE', wrapped, {
        statusCode: status,
        cause: err,
      });
    default:
      return new AIProviderError('UNKNOWN', wrapped, { cause: err });
  }
}