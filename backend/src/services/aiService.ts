import { getProviderForModel, getDefaultModel } from '../config/aiProviders';
import * as googleProvider from './providers/googleProvider';
import * as openaiCompatibleProvider from './providers/openaiCompatibleProvider';
import { stripThinkBlocks } from '../utils/stripThinkBlocks';
import type { ChatMessage, StreamChunk } from '../types/chat';

// Streams a chat completion from the appropriate provider.
// The provider is selected based on the requested model.
// Reasoning blocks emitted by some models (e.g. Qwen) are removed
// from the stream before it reaches the SSE layer.
//
// The optional AbortSignal is forwarded to the underlying provider so
// that a client disconnect stops the upstream request (and any pending
// retries) immediately, instead of burning through the free-tier RPM
// budget on requests nobody will ever read.
//
// Dispatch is driven by ProviderConfig.sdk:
//   - 'google-native'     -> googleProvider (native @google/genai SDK)
//   - 'openai-compatible' -> openaiCompatibleProvider (shared OpenAI SDK
//                            wrapper for Groq and any future
//                            OpenAI-compatible provider)
//
// Stage 9: the generator now yields StreamChunk items instead of raw
// strings. Content chunks carry the streamed text; an optional final
// usage chunk carries the token accounting for the response. The
// controller turns each kind into a distinct SSE payload.
export async function* streamChatCompletion(
  messages: ChatMessage[],
  model?: string,
  signal?: AbortSignal
): AsyncGenerator<StreamChunk> {
  const effectiveModel = model ?? getDefaultModel();
  const provider = getProviderForModel(effectiveModel);

  let source: AsyncGenerator<StreamChunk>;

  if (provider.sdk === 'google-native') {
    source = googleProvider.streamChatCompletion(
      messages,
      effectiveModel,
      signal
    );
  } else if (provider.sdk === 'openai-compatible') {
    source = openaiCompatibleProvider.streamChatCompletion(
      messages,
      effectiveModel,
      provider,
      signal
    );
  } else {
    throw new Error(`Unsupported AI provider SDK: ${String(provider.sdk)}`);
  }

  yield* stripThinkBlocks(source);
}