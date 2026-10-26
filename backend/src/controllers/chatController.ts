import type { Request, Response } from 'express';
import { streamChatCompletion } from '../services/aiService';
import { asyncHandler } from '../utils/asyncHandler';
import { AIProviderError, classifyUpstreamError } from '../utils/aiError';
import type { QuotaLocals } from '../middleware/modelQuotaLimiter';
import type { ChatRequest } from '../types/chat';

export const chat = asyncHandler(async (req: Request, res: Response) => {
  const { messages, model } = req.body as ChatRequest;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  // Abort the upstream request as soon as the client disconnects.
  //
  // Without this, the retry loop in googleProvider keeps firing requests
  // to Google even though nobody is listening, burning through the
  // free-tier RPM budget. The AbortController is forwarded all the way
  // down to the OpenAI SDK's `create()` call, which cancels the
  // underlying HTTP request and unblocks the SSE generator.
  const abortController = new AbortController();
  let clientDisconnected = false;

  res.on('close', () => {
    clientDisconnected = true;
    if (!res.writableEnded) {
      abortController.abort();
    }
  });

  try {
    // v0.15.2: emit the post-consume per-IP quota snapshot as the
    // FIRST SSE event, immediately after the headers are flushed.
    //
    // modelQuotaConsume runs in the middleware chain and decrements
    // the counter for the requested model before this handler is
    // invoked, so res.locals.quota already reflects the final
    // (post-charge) state at this point.
    //
    // Previously this payload was emitted only immediately before the
    // terminal [DONE] marker. That was invisible to the client in the
    // "abort between request and first content chunk" case: the
    // backend had already charged the quota, but the SSE stream never
    // reached [DONE], so the badge kept showing the stale pre-charge
    // count until the next manual refresh. Emitting it up front makes
    // the badge update as soon as the request is accepted, matching
    // the server-side truth even if the stream is aborted before any
    // content is delivered.
    //
    // The payload is optional and additive: clients that do not
    // understand the quota field simply ignore it, so the SSE
    // contract stays backward-compatible.
    const initialQuota = res.locals.quota as QuotaLocals | undefined;
    if (initialQuota) {
      res.write(`data: ${JSON.stringify({ quota: initialQuota })}\n\n`);
    }

    for await (const chunk of streamChatCompletion(
      messages,
      model,
      abortController.signal
    )) {
      if (clientDisconnected || res.writableEnded) {
        break;
      }
      if (chunk.type === 'content') {
        res.write(`data: ${JSON.stringify({ content: chunk.text })}\n\n`);
      } else if (chunk.type === 'usage') {
        // Stage 9: emit the token accounting exactly once, immediately
        // before the terminal [DONE] marker. The frontend consumes it
        // to render per-message metrics (latency + prompt/completion
        // tokens). Clients that do not understand the field simply
        // ignore it, so the change is backward-compatible.
        res.write(`data: ${JSON.stringify({ usage: chunk.usage })}\n\n`);
      }
    }

    if (!clientDisconnected && !res.writableEnded) {
      // v0.15.2: the per-IP quota snapshot used to be emitted here,
      // just before [DONE]. It has been moved to the first event
      // (above) so clients that abort between the request and the
      // first chunk still see the updated remaining count. Keeping a
      // duplicate emit here would fire onQuota twice per request on
      // the client, so it has been removed. The SSE wire format is
      // unchanged: data: {"quota": ...} remains an optional payload
      // that older clients ignore.
      res.write('data: [DONE]\n\n');
      res.end();
    }
  } catch (error) {
    // Order of checks matters.
    //
    // 1. An intentional client-triggered abort is NOT an error. On
    //    abort the provider throws a generic "Request aborted" Error,
    //    which would otherwise be classified as UNKNOWN and could be
    //    forwarded to the client, making Stop look like a failure.
    //    Bail out before touching the classifier.
    // 2. Otherwise the terminal error is either already a typed
    //    AIProviderError (the usual case: it came from a provider or
    //    from getProviderForModel) or a raw error we classify here as
    //    a defensive fallback.
    // 3. Only then serialize the SSE error payload - and only if the
    //    client is still connected.
    if (abortController.signal.aborted) {
      return;
    }

    const aiErr =
      error instanceof AIProviderError
        ? error
        : classifyUpstreamError(error, 'Upstream');

    console.error(`[Chat Error] ${aiErr.code}: ${aiErr.message}`);

    if (!clientDisconnected && !res.writableEnded) {
      res.write(
        `data: ${JSON.stringify({
          error: aiErr.message,
          code: aiErr.code,
          retryAfterSec: aiErr.retryAfterSec,
        })}\n\n`
      );
      res.end();
    }
  }
});