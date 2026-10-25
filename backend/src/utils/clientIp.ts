// backend/src/utils/clientIp.ts
//
// v0.15.3: stable client IP resolution for quota accounting.
//
// Problem
// -------
// On the Render deployment fronted by Cloudflare, Express's req.ip
// does not resolve to the real client IP. The socket that Express sees
// belongs to a Render-internal proxy whose address (10.x.x.x) changes
// between requests, and the default trust proxy setting is not deep
// enough to reach the client address. As a result, quota keys built
// from req.ip differ on every request and per-IP quota enforcement is
// effectively bypassed.
//
// Real XFF shape on this deployment
// --------------------------------
// The X-Forwarded-For header contains three entries:
//   "<client>, <cloudflareEdge>, <renderEdge>"
// Example: "128.124.208.152, 172.70.247.166, 10.199.247.25".
// The client address (first entry) is stable across requests from the
// same user, while req.ip (10.x.x.x) changes on every request.
//
// Why not the leftmost XFF entry
// ------------------------------
// Cloudflare preserves any XFF prefix supplied by the client, so the
// leftmost entry can be spoofed. The safe address is the one exactly
// TRUSTED_PROXY_HOPS entries to the LEFT of the socket, where
// TRUSTED_PROXY_HOPS is the number of trusted proxy layers between the
// app and the real client. On the current deployment that is 2
// (Render edge + Cloudflare edge).
//
// Resolution algorithm
// --------------------
// entries = XFF.split(',').trim().filter(non-empty)
// if entries.length >= TRUSTED_PROXY_HOPS + 1:
//     return entries[entries.length - TRUSTED_PROXY_HOPS - 1]
// else:
//     return req.ip ?? 'unknown'
//
// With TRUSTED_PROXY_HOPS = 2 and XFF = [client, cfEdge, rEdge]:
//   entries.length = 3 >= 3  ->  entries[3 - 2 - 1] = entries[0] = client.  OK
//
// With a spoofed prefix (XFF = [spoof, client, cfEdge, rEdge]):
//   entries.length = 4 >= 3  ->  entries[4 - 2 - 1] = entries[1] = client.  OK
//
// With a truncated XFF (XFF = [client, cfEdge]):
//   entries.length = 2 < 3   ->  req.ip.  Same as pre-fix behavior.
//
// The helper never throws and has no side effects, so it is safe to
// call from any middleware or route handler.
//
// Configuration
// -------------
// Set TRUSTED_PROXY_HOPS in the environment to change the assumed
// proxy depth. The default is 2 (Render edge + Cloudflare edge).
// A value of 0 disables XFF-based resolution entirely and makes the
// helper return req.ip verbatim, which is the correct behavior when
// trust proxy is configured correctly in server.ts.

import type { Request } from 'express';

// Number of trusted proxy layers between the app and the real client.
// Default 2 = Render edge + Cloudflare edge. Override via the
// TRUSTED_PROXY_HOPS environment variable when the deployment shape
// changes.
const TRUSTED_PROXY_HOPS = (() => {
  const raw = process.env.TRUSTED_PROXY_HOPS;
  if (!raw) {
    return 2;
  }
  const parsed = parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return 2;
  }
  return parsed;
})();

// Parse the X-Forwarded-For header into a clean ordered list of IPs.
// Express can hand us either a string or a string[] depending on the
// underlying HTTP parser, so both shapes are handled.
function parseXff(header: string | string[] | undefined): string[] {
  if (typeof header === 'string') {
    return header
      .split(',')
      .map((part) => part.trim())
      .filter((part) => part.length > 0);
  }
  if (Array.isArray(header)) {
    return header
      .flatMap((part) => part.split(','))
      .map((part) => part.trim())
      .filter((part) => part.length > 0);
  }
  return [];
}

// True when the address is a private / loopback / link-local address.
// This is a strong hint that the proxy chain is not being resolved all
// the way down to the real client. Used only by the optional
// diagnostic log; never affects decisions.
export function isPrivateAddress(address: string): boolean {
  return (
    /^10\./.test(address) ||
    /^127\./.test(address) ||
    /^192\.168\./.test(address) ||
    /^169\.254\./.test(address) ||
    /^172\.(1[6-9]|2[0-9]|3[01])\./.test(address) ||
    address === '::1' ||
    /^f[cd][0-9a-f]{2}:/i.test(address) ||
    /^fe80:/i.test(address)
  );
}

// Resolve the stable client IP for the current request.
export function getClientIp(req: Request): string {
  if (TRUSTED_PROXY_HOPS === 0) {
    return req.ip ?? 'unknown';
  }
  const entries = parseXff(req.headers['x-forwarded-for']);
  if (entries.length >= TRUSTED_PROXY_HOPS + 1) {
    return entries[entries.length - TRUSTED_PROXY_HOPS - 1];
  }
  return req.ip ?? 'unknown';
}