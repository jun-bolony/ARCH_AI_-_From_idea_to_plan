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

// ---------------------------------------------------------------------------
// Structured project response (Stage 4, generalized in Stage 5/6).
//
// The assistant may reply in one of two modes, discriminated by "kind":
//   - "plan"   : structured development plan for a project idea
//   - "answer" : free-form Markdown reply (definitions, follow-ups, etc.)
//
// The "plan" shape is intentionally minimal:
//   - "summary", "stack" and "risks" are mandatory;
//   - everything between "stack" and "risks" is a dynamic array of
//     "sections" whose titles and content the model chooses per project.
//
// If parsing fails entirely, the raw content is rendered as Markdown.
// ---------------------------------------------------------------------------

export interface ProjectStackOption {
  name: string;
  note: string;
}

export interface ProjectStackArea {
  area: string;
  options: ProjectStackOption[];
}

export interface ProjectTableSection {
  title: string;
  type: 'table';
  columns: string[];
  rows: string[][];
}

export interface ProjectListItem {
  title: string;
  description?: string;
}

export interface ProjectListSection {
  title: string;
  type: 'list';
  items: ProjectListItem[];
}

export type ProjectSection = ProjectTableSection | ProjectListSection;

export type ProjectPlanRiskSeverity = 'low' | 'medium' | 'high';

export interface ProjectPlanRisk {
  title: string;
  description?: string;
  severity?: ProjectPlanRiskSeverity;
}

export interface ProjectPlan {
  kind: 'plan';
  summary: string;
  stack: ProjectStackArea[];
  sections: ProjectSection[];
  risks: ProjectPlanRisk[];
}

export interface ProjectAnswer {
  kind: 'answer';
  text: string;
}

export type ProjectResponse = ProjectPlan | ProjectAnswer;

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