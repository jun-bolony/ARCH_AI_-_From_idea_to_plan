// backend/src/types/chat.ts

import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions';

export type ChatMessage = ChatCompletionMessageParam;

export interface ChatRequest {
  messages: ChatMessage[];
  model?: string;
}

// Token usage reported by an upstream provider for a single completion.
// Every supported provider (Google Gemini and any OpenAI-compatible
// upstream) reports all three counters together in the final chunk of
// the stream, so they are modelled as one atomic unit.
//
// Used by Stage 9 (metrics and quality assessment): the provider
// attaches a TokenUsage to a "usage" StreamChunk, the controller
// serializes it into a dedicated SSE payload, and the frontend renders
// it below each assistant response.
export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

// A single item yielded by the streaming pipeline.
//
// Before Stage 9 the providers yielded raw strings. Metrics require the
// provider to emit a final usage summary after all content chunks have
// been produced. Rather than smuggle that summary through a side
// channel (a mutable object passed by reference), the generator yields
// a discriminated union:
//
//   - "content" chunks carry the streamed text and are produced zero or
//     more times per request.
//   - "usage" chunks carry the token accounting and are produced at most
//     once, immediately after the last content chunk (and never when the
//     stream was aborted before completion, or when the upstream did not
//     report usage).
//
// Consumers:
//   - stripThinkBlocks forwards "usage" chunks unchanged and applies the
//     <think>-block state machine only to "content" chunks.
//   - chatController turns each variant into a distinct SSE payload
//     ({"content": "..."} or {"usage": {...}}).
export type StreamChunk =
  | { type: 'content'; text: string }
  | { type: 'usage'; usage: TokenUsage };