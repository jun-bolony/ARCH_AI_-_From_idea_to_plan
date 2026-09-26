import { getProviderForModel, getDefaultModel } from '../config/aiProviders';
import * as googleProvider from './providers/googleProvider';
import * as groqProvider from './providers/groqProvider';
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
export async function* streamChatCompletion(
  messages: ChatMessage[],
  model?: string,
  signal?: AbortSignal
): AsyncGenerator<string> {
  const effectiveModel = model ?? getDefaultModel();
  const provider = getProviderForModel(effectiveModel);

  let source: AsyncGenerator<string>;

  if (provider.name === 'Google Gemini') {
    source = googleProvider.streamChatCompletion(
      messages,
      effectiveModel,
      signal
    );
  } else if (provider.name === 'Groq') {
    source = groqProvider.streamChatCompletion(messages, effectiveModel, signal);
  } else {
    throw new Error(`Unsupported AI provider: ${provider.name}`);
  }

  yield* stripThinkBlocks(source);
}