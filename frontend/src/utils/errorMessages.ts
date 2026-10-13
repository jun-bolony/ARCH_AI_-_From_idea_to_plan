// Maps a machine-readable error code from the backend to a user-facing
// message for the ErrorSnackbar.
//
// This module is intentionally pure (no React, no DOM, no side effects)
// and lives in utils/ alongside the other formatting helpers. It is the
// single boundary where "raw technical error" becomes "human-readable
// text", so ChatPage and ErrorSnackbar stay presentation-only.
//
// When i18n lands (ROADMAP Stage 12), the returned strings naturally
// become translation keys (t('errors.RATE_LIMITED', { sec })).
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

export function formatErrorMessage(err: ParsedApiError): string {
  switch (err.code) {
    case 'RATE_LIMITED':
      return err.retryAfterSec !== undefined
        ? `You're sending requests too fast. Try again in ${err.retryAfterSec}s.`
        : `You're sending requests too fast. Please wait a moment.`;
    case 'MODEL_QUOTA_EXCEEDED':
      return `You have reached your daily request limit for this model. Pick another model or come back tomorrow.`;
    case 'QUOTA_EXCEEDED':
      return `Daily quota for this model is exhausted. Try another model or come back tomorrow.`;
    case 'INVALID_API_KEY':
      return `Server configuration error. The API key is invalid - please contact the maintainer.`;
    case 'MODEL_NOT_FOUND':
      return `The selected model is no longer available. Please pick another from the list.`;
    case 'UPSTREAM_UNAVAILABLE':
      return `The AI provider is temporarily unavailable. Please try again in a moment.`;
    case 'INVALID_JSON':
      return `The model produced an invalid response. Try again or switch to a larger model.`;
    case 'BAD_REQUEST':
      return `The request was rejected by the AI provider. Try shortening your prompt.`;
    case 'NETWORK_ERROR':
      return `Cannot reach the server. Check your connection and try again.`;
    case 'ABORTED':
      // Never surfaced: AbortError is filtered before reaching the snackbar.
      return '';
    default:
      // Unknown code: fall back to the raw upstream message (better than
      // showing a totally generic text when we cannot classify), or to a
      // short generic string if the backend did not send one.
      return err.rawMessage || 'Something went wrong. Please try again.';
  }
}