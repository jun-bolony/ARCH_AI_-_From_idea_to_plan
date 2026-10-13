// backend/src/utils/quotaStore.ts
//
// In-memory quota store for per-model request accounting.
//
// v0.13.0: introduced alongside the per-IP per-model and global
// per-model limiters. The store is intentionally not backed by any
// database: the project is Zero Server Storage by design, and the
// free-tier quota is a best-effort safety net rather than a billing
// contract.
//
// Caveat: the store is reset on every process restart. On Render the
// Cron-Job.org "alarm clock" pings /api/health every five minutes,
// which keeps the instance warm and therefore keeps the in-memory
// counters alive for long stretches. A redeploy still resets the
// counters; that is an accepted trade-off.
//
// The store is keyed by an opaque string. Callers are responsible for
// namespacing their keys (e.g. "ip:<addr>:<model>" or "global:<model>").
// Each key holds a fixed-window counter: once the window expires the
// counter is reset lazily on the next access.

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export interface ConsumeResult {
  // true when the request was admitted (count incremented); false when
  // the bucket is already at or above the limit.
  ok: boolean;
  // Remaining requests after this consume() call. Never negative.
  remaining: number;
  // Unix epoch milliseconds at which the current window resets.
  resetAt: number;
}

// Consumes one request from the bucket identified by `key`. When the
// bucket does not exist or has expired, a fresh window is opened. When
// the bucket is already at `max`, the call is rejected and the current
// window's reset time is returned unchanged.
export function consume(
  key: string,
  max: number,
  windowMs: number,
): ConsumeResult {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowMs;
    buckets.set(key, { count: 1, resetAt });
    return { ok: true, remaining: Math.max(0, max - 1), resetAt };
  }

  if (existing.count >= max) {
    return { ok: false, remaining: 0, resetAt: existing.resetAt };
  }

  existing.count += 1;
  return {
    ok: true,
    remaining: Math.max(0, max - existing.count),
    resetAt: existing.resetAt,
  };
}

// Returns how many requests are still available for the given bucket
// without touching the counter. Used by GET /api/quota. When the bucket
// does not exist or has expired, the full `max` is reported.
export function getRemaining(key: string, max: number): number {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    return max;
  }

  return Math.max(0, max - existing.count);
}

// Returns the current window's reset time, or null when no live window
// exists. Exposed for completeness; not used by the current UI.
export function getResetAt(key: string): number | null {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    return null;
  }

  return existing.resetAt;
}

// Drops all counters. Not called in production code: exposed so future
// tests can reset state without restarting the process.
export function clearAll(): void {
  buckets.clear();
}