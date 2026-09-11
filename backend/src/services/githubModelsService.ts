import OpenAI from 'openai';
import type { ChatMessage } from '../types/chat';

const client = new OpenAI({
  baseURL: 'https://models.inference.ai.azure.com',
  apiKey: process.env.GITHUB_TOKEN,
});

export async function* streamChatCompletion(
  messages: ChatMessage[],
  model: string = 'gpt-4o'
): AsyncGenerator<string> {
  const stream = await client.chat.completions.create({
    model,
    messages,
    stream: true,
    temperature: 0.7,
  });

  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content || '';
    if (content) yield content;
  }
}