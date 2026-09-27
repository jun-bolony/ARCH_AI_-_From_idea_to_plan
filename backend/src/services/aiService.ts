import { getProviderForModel, getDefaultModel } from '../config/aiProviders';
import * as googleProvider from './providers/googleProvider';
import * as openaiCompatibleProvider from './providers/openaiCompatibleProvider';
import { stripThinkBlocks } from '../utils/stripThinkBlocks';
import type { ChatMessage } from '../types/chat';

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
export async function* streamChatCompletion(
  messages: ChatMessage[],
  model?: string,
  signal?: AbortSignal
): AsyncGenerator<string> {
  const effectiveModel = model ?? getDefaultModel();
  const provider = getProviderForModel(effectiveModel);

  let source: AsyncGenerator<string>;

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