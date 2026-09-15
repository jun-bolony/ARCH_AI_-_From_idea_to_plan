// frontend/src/types/chat.ts

export type ChatRole = 'user' | 'assistant';

export interface UIMessage {
  id: string;
  role: ChatRole;
  content: string;
  keyIdeas?: string[];
  isStreaming?: boolean;
  timestamp: number;
}

export interface ChatApiMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatRequest {
  messages: ChatApiMessage[];
  model?: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
}

// Available models grouped by provider.
// Kept in sync with backend/src/config/aiProviders.ts.
//
// Note: gemini-3.7-flash was removed because it consistently returned
// 503 UNAVAILABLE on the free tier.
export const AVAILABLE_MODELS = [
  { value: 'gemini-flash-latest', label: 'Gemini Flash Latest (Google)' },
  { value: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Google)' },
  { value: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash (Google)' },
  { value: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash (Google)' },
  { value: 'openai/gpt-oss-120b', label: 'GPT-OSS 120B (Groq)' },
  { value: 'openai/gpt-oss-20b', label: 'GPT-OSS 20B (Groq)' },
  { value: 'qwen/qwen3.8-27b', label: 'Qwen 3.8 27B (Groq)' },
  { value: 'qwen/qwen3.6-27b', label: 'Qwen 3.6 27B (Groq)' },
] as const;