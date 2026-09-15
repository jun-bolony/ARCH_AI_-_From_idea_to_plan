import OpenAI from 'openai';
import { getProviderByName } from '../../config/aiProviders';
import type { ChatMessage } from '../../types/chat';

const config = getProviderByName('groq');
const apiKey = process.env[config.apiKeyEnvVar];

if (!apiKey) {
  throw new Error(
    `${config.apiKeyEnvVar} is not defined. Add it to backend/.env before starting the server.`
  );
}

// Groq OpenAI-compatible endpoint.
const client = new OpenAI({
  baseURL: config.baseURL,
  apiKey,
});

export async function* streamChatCompletion(
  messages: ChatMessage[],
  model: string = config.defaultModel
): AsyncGenerator<string> {
  let stream;
  try {
    stream = await client.chat.completions.create({
      model,
      messages,
      stream: true,
      temperature: 0.7,
      // Prevent mid-response truncation on long structured answers.
      // 8192 is well within every supported model's output limit
      // (gpt-oss: 65536, qwen3: 16384).
      max_tokens: 8192,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unknown AI service error';
    throw new Error(`Groq AI service error: ${message}`);
  }

  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content || '';
    if (content) yield content;
  }
}