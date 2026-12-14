// Maps a machine-readable error code from the backend to a user-facing
// message for the ErrorSnackbar.
//
// This module is intentionally pure (no React, no DOM, no side effects)
// and lives in utils/ alongside the other formatting helpers. It is the
// single boundary where "raw technical error" becomes "human-readable
// text", so ChatPage and ErrorSnackbar stay presentation-only.
//
// Classified errors are translated at the UI boundary through the
// translator passed by the caller; unknown upstream messages stay intact.
//
// v0.13.1: MODEL_QUOTA_EXCEEDED was added as a distinct code for the
// per-IP per-model exhaustion case. Before this, the per-model
// limiter reused RATE_LIMITED, which made the frontend show the
// generic "slow down" message ("You're sending requests too fast")
// instead of a message that explains the actual cause ("you have
// reached your daily limit for this model"). RATE_LIMITED remains
// reserved for the burst / sustained chain.

export interface ParsedApiError {
  code: string;
  rawMessage: string;
  retryAfterSec?: number;
}

export function formatErrorMessage(
  err: ParsedApiError,
  t: (key: string, params?: Record<string, string | number>) => string,
): string {
  switch (err.code) {
    case 'RATE_LIMITED':
      return err.retryAfterSec !== undefined
        ? t('errors.rateLimitedWithWait', { seconds: err.retryAfterSec })
        : t('errors.rateLimited');
    case 'MODEL_QUOTA_EXCEEDED':
      return t('errors.modelQuotaExceeded');
    case 'QUOTA_EXCEEDED':
      return t('errors.quotaExceeded');
    case 'INVALID_API_KEY':
      return t('errors.invalidApiKey');
    case 'MODEL_NOT_FOUND':
      return t('errors.modelNotFound');
    case 'UPSTREAM_UNAVAILABLE':
      return t('errors.upstreamUnavailable');
    case 'INVALID_JSON':
      return t('errors.invalidJson');
    case 'BAD_REQUEST':
      return t('errors.badRequest');
    case 'NETWORK_ERROR':
      return t('errors.network');
    case 'ABORTED':
      return '';
    default:
      return err.rawMessage || t('errors.unexpected');
  }
}
