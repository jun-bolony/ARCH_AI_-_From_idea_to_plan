// frontend/src/types/chat.ts

export type ChatRole = 'user' | 'assistant';

// Token accounting for a single assistant response, as reported by the
// upstream provider. Populated from the final SSE chunk emitted by
// POST /api/chat (Stage 9).
export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

// End-to-end metrics for one assistant response. latencyMs is measured
// on the client around the streamChat() call; the token counters come
// from the backend's final usage chunk.
export interface MessageMetrics extends TokenUsage {
  latencyMs: number;
}

// Per-response rating. "saved" means the user wants to keep this
// answer; "dismissed" means the user explicitly discarded it. The
// field is optional: an unrated response has no feedback.
export type MessageFeedback = 'saved' | 'dismissed';

export interface UIMessage {
  id: string;
  role: ChatRole;
  content: string;
  keyIdeas?: string[];
  isStreaming?: boolean;
  timestamp: number;
  // Which model produced this assistant response. Set only for assistant
  // messages that were generated in compare mode. Undefined for user
  // messages and for assistant messages produced in single mode.
  modelId?: string;
  // Groups two assistant responses that belong to the same user turn in
  // compare mode. ChatPage renders all consecutive messages sharing the
  // same comparePairId as a single visual pair inside a SplitView.
  comparePairId?: string;
  // Stage 9: latency and token accounting, populated once the response
  // has finished streaming (or undefined when the stream ended with an
  // error before the final usage chunk arrived). Persisted in
  // sessionStorage together with the rest of the message.
  metrics?: MessageMetrics;
  // Stage 9: per-response rating. Undefined until the user clicks
  // either Save or Dismiss. Persisted in sessionStorage.
  feedback?: MessageFeedback;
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
// Stage 5 (Summary + Detail): "summary" is an array of short bullet strings.
// Only these bullets are shown in the collapsed card; the rest of the plan
// is revealed when the user expands the card.
//
// AI-generated plan title (post-Stage 15): "title" is a short, project-
// specific header that replaces the previously hard-coded "Development
// Plan" label on the IdeaCard / DiffPlanCard header. It is written in
// the user's language and mirrors what the plan is about, so the user
// can recognize each card at a glance. Legacy sessions that predate the
// field are upgraded by the parser, which falls back to 'Development
// Plan' when "title" is missing.
//
// Localised fixed section labels: "labels" supplies the three fixed
// section titles (Summary / Tech Stack / Risks) in the user's language.
// The parser always returns a complete object; legacy payloads that omit
// the field receive the classic English defaults so the card never shows
// an empty header.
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
  // AI-generated, user-language, 2-6 word title naming the project.
  // Rendered as the header of the IdeaCard / DiffPlanCard. Always
  // present: the parser falls back to 'Development Plan' when the
  // model omits the field (legacy payloads) so the card header never
  // becomes empty.
  title: string;
  // Localised titles for the three fixed sections of the plan card.
  // Always present after parsing; the parser supplies English defaults
  // when the model (or a legacy payload) omits the field.
  labels: {
    summary: string;
    stack: string;
    risks: string;
  };
  summary: string[];
  stack: ProjectStackArea[];
  sections: ProjectSection[];
  risks: ProjectPlanRisk[];
}

export interface ProjectAnswer {
  kind: 'answer';
  text: string;
}

export type ProjectResponse = ProjectPlan | ProjectAnswer;

// ---------------------------------------------------------------------------
// Model registry (v0.15.1: static + dynamic).
// ---------------------------------------------------------------------------

// v0.18.18: provider identifiers are used only for model-selector presentation.
export type ModelProvider = 'groq' | 'google' | 'openrouter';

// Shape of one entry in the model selector. Used by AVAILABLE_MODELS
// (static Groq + Google), by the model registry (which merges dynamic
// OpenRouter entries), and by the useOpenRouterModels hook.
export interface AvailableModel {
  value: string;
  label: string;
  provider?: ModelProvider;
}

// Static models shown in the model selector. Kept in sync with
// backend/src/config/aiProviders.ts.
//
// Ordering: Groq models first, then Google models. ChatPage initializes
// selectedModel to AVAILABLE_MODELS[0].value, so the first entry here is
// also the default model in the UI. It must match DEFAULT_MODEL on the
// backend (openai/gpt-oss-120b). The Compare-mode default for the
// second column (DEFAULT_COMPARE_MODEL_B in chatPageHelpers.ts) is the
// first Google model in this list, so Google entries must remain
// contiguous and immediately follow the Groq block.
//
// OpenRouter models are NOT listed here. As of v0.15.1 they are
// fetched at runtime from GET /api/models/openrouter-free and merged
// into the selector by useOpenRouterModels. See
// utils/modelRegistry.ts.
//
// Removed models:
//   - gemini-flash-latest: removed as a duplicate of gemini-3.8-flash
//     (the alias resolved to the same upstream model). Keeping only the
//     explicit versioned id removes redundant quota accounting and a
//     duplicated entry in the selector.
//   - gemini-3.7-flash: consistently returned 503 UNAVAILABLE on the
//     free tier.
//   - qwen/qwen3.6-27b: Groq's API now returns 404 NOT_FOUND for it -
//     the model no longer exists upstream.
export const AVAILABLE_MODELS: readonly AvailableModel[] = [
  // Groq
  {
    value: 'openai/gpt-oss-120b',
    label: 'GPT-OSS 120B',
    provider: 'groq',
  },
  {
    value: 'openai/gpt-oss-20b',
    label: 'GPT-OSS 20B',
    provider: 'groq',
  },
  {
    value: 'qwen/qwen3.8-27b',
    label: 'Qwen 3.8 27B',
    provider: 'groq',
  },
  // Google
  {
    value: 'gemini-3.8-flash',
    label: 'Gemini 3.8 Flash',
    provider: 'google',
  },
  {
    value: 'gemini-3.6-flash',
    label: 'Gemini 3.6 Flash',
    provider: 'google',
  },
  {
    value: 'gemini-3.5-flash',
    label: 'Gemini 3.5 Flash',
    provider: 'google',
  },
];