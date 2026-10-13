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
      // v0.13.0: forward the post-consume per-IP quota snapshot for
      // the requested model (set by modelQuotaLimiter). The payload is
      // emitted immediately before [DONE] so the UI can update the
      // quota badge without a separate GET /api/quota round-trip.
      // Clients that do not understand the field simply ignore it, so
      // the SSE contract remains backward-compatible.
      const quota = res.locals.quota as QuotaLocals | undefined;
      if (quota) {
        res.write(`data: ${JSON.stringify({ quota })}\n\n`);
      }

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