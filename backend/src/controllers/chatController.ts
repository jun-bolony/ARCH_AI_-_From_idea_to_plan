import type { Request, Response } from 'express';
import { streamChatCompletion } from '../services/aiService';
import { asyncHandler } from '../utils/asyncHandler';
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
      res.write('data: [DONE]\n\n');
      res.end();
    }
  } catch (error) {
    // An intentional client-triggered abort is not an error condition.
    // Everything else is logged and reported to the still-connected client.
    if (!abortController.signal.aborted) {
      console.error('[Chat Error]', error);
    }

    if (!clientDisconnected && !res.writableEnded) {
      res.write(`data: ${JSON.stringify({ error: 'AI service error' })}\n\n`);
      res.end();
    }
  }
});