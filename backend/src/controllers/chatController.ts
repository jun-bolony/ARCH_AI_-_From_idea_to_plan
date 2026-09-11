import type { Request, Response } from 'express';
import { streamChatCompletion } from '../services/githubModelsService';
import { asyncHandler } from '../utils/asyncHandler';
import type { ChatRequest } from '../types/chat';

export const chat = asyncHandler(async (req: Request, res: Response) => {
  const { messages, model } = req.body as ChatRequest;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  try {
    for await (const chunk of streamChatCompletion(messages, model)) {
      res.write(`data: ${JSON.stringify({ content: chunk })}\n\n`);
    }
    res.write('data: [DONE]\n\n');
    res.end();
  } catch (error) {
    console.error('[Chat Error]', error);
    res.write(`data: ${JSON.stringify({ error: 'AI service error' })}\n\n`);
    res.end();
  }
});