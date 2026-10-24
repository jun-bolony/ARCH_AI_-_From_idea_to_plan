// frontend/src/pages/chatPageHelpers.ts
//
// Pure helpers extracted from ChatPage.tsx as part of the file-size
// refactor. Everything in this module is non-React, deterministic and
// side-effect free (with the sole exception of generateId, which reads
// the clock and Math.random to produce a locally-unique id).
//
// The behavior is byte-for-byte identical to what previously lived
// inside ChatPage.tsx; this module was created only to keep the page
// component focused on state, effects and layout.
//
// Note: the legacy computePairDiffLabel helper (and its underlying
// computePlanDiff import from utils/compareResponses.ts) has been
// removed. The top-level "Differs: ..." indicator it produced always
// reported the same sections and added no actionable information on top
// of the inline highlighting already provided by DiffPlanCard.
//
// Preferences (adaptive planning): buildConversation accepts an
// optional preference block that is appended to the system prompt of
// the outgoing request. The block is produced by
// utils/preferences.ts and is only present once the user's thumbs up /
// thumbs down signal has crossed a minimum threshold. Until then the
// effective prompt is byte-for-byte identical to the raw system prompt.
//
// AI-generated plan title (post-Stage 15):
//   - normalizeAssistantContentForHistory now emits the plan's own
//     `title` as the Markdown heading instead of the previous hard-
//     coded "Development Plan". This keeps the model's context
//     self-consistent across turns: the model sees the same header
//     that the user sees in the card.
//
// v0.15.1 (dynamic OpenRouter whitelist):
//   - getModelLabel now delegates to the model registry in
//     utils/modelRegistry. The registry is pre-populated at module load
//     with the static AVAILABLE_MODELS (Groq + Google) and is extended
//     at runtime by useOpenRouterModels with the OpenRouter free-model
//     whitelist. This keeps every model-label consumer (message chips,
//     ModelQuotaBadge, filter sidebar) on the same source of truth
//     without touching call sites.
//   - AVAILABLE_MODELS itself is still imported here for the Compare
//     defaults (DEFAULT_COMPARE_MODEL_A / B). Those defaults must
//     remain static so that the out-of-the-box compare pair stays
//     Groq-vs-Google regardless of which dynamic models are loaded.

import { AVAILABLE_MODELS } from '../types/chat';
import type {
  ChatApiMessage,
  ProjectResponse,
  UIMessage,
} from '../types/chat';
import { getModelLabel as lookupModelLabel } from '../utils/modelRegistry';
import { parseProjectResponse } from '../utils/parseProjectPlan';

// A parsed message entry. In single mode each entry becomes its own row
// in the feed; in compare mode two entries that share a comparePairId
// are merged into one row with two sides.
export interface RenderedMessage {
  message: UIMessage;
  parsed: ProjectResponse | null;
}

// A visual row in the feed. In single mode a row always contains one
// side. In compare mode, two assistant messages that share a
// comparePairId are grouped into one row with two sides.
export interface RenderRow {
  key: string;
  sides: RenderedMessage[];
}

// Default models for compare mode. The first Google model in the list
// is used as the default for Model B so that the out-of-the-box
// comparison shows a cross-provider pair (Groq vs Google) rather than
// two models from the same provider.
//
// Both defaults are computed from AVAILABLE_MODELS (the static list),
// not from getAllModels(), so that the initial compare pair never
// depends on which dynamic models happen to be loaded at runtime.
export const DEFAULT_COMPARE_MODEL_A = AVAILABLE_MODELS[0].value;
export const DEFAULT_COMPARE_MODEL_B =
  AVAILABLE_MODELS.find((option) => option.value.startsWith('gemini-'))
    ?.value ??
  AVAILABLE_MODELS[1]?.value ??
  AVAILABLE_MODELS[0].value;

// Generates a locally-unique id for a message or a compare pair. The
// combination of a millisecond timestamp and a random suffix is
// sufficient for the lifetime of a single browser tab.
export const generateId = (): string =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

// Returns the human-readable label for a given model id.
//
// v0.15.1: delegates the lookup to utils/modelRegistry so that
// dynamically-fetched OpenRouter models resolve through the same code
// path as static Groq / Google models. The empty-input fallback
// ('Assistant') is preserved at this level to match the pre-v0.15.1
// behavior of this function (the registry itself returns an empty
// string for undefined so it can be used in contexts where "Assistant"
// would be misleading, e.g. quota badges with no selected model).
export function getModelLabel(modelId?: string): string {
  return modelId ? lookupModelLabel(modelId) : 'Assistant';
}

// Formats a latency value (in milliseconds) into a compact human
// readable string. Values below one second are shown as "Nms", longer
// values as "N.NNs". Used by MessageMetricsBar and SessionDashboard
// (Stage 9).
export function formatLatency(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) {
    return '-';
  }
  if (ms < 1000) {
    return `${Math.round(ms)}ms`;
  }
  return `${(ms / 1000).toFixed(2)}s`;
}

// Converts an assistant message's raw content into a clean,
// human-readable form suitable for replaying back to the model.
// Replaying the raw JSON was the root cause of two user-visible bugs:
//   1. The model, seeing its own JSON as conversation history, started
//      to echo it with subtle schema drift, which the parser rejected.
//      The result was raw JSON leaking into the chat feed instead of a
//      card.
//   2. Successful plan cards could lose their parse result on
//      subsequent renders when the surrounding conversation changed.
// For "answer" responses we simply replay the "text" field. For "plan"
// responses we render a compact Markdown representation that mirrors
// what the user actually sees in the card, using the AI-generated
// plan.title as the heading. Unparsable content is passed through
// unchanged so the model still sees whatever the previous turn
// produced.
export function normalizeAssistantContentForHistory(
  content: string,
): string {
  const parsed = parseProjectResponse(content);
  if (!parsed) {
    return content;
  }

  if (parsed.kind === 'answer') {
    return parsed.text;
  }

  const lines: string[] = [`## ${parsed.title}`, '', '### Summary'];
  parsed.summary.forEach((bullet) => lines.push(`- ${bullet}`));

  if (parsed.stack.length > 0) {
    lines.push('', '### Tech Stack');
    parsed.stack.forEach((area) => {
      const alternatives = area.options
        .map((option) =>
          option.note ? `${option.name} (${option.note})` : option.name,
        )
        .join('; ');
      lines.push(`- **${area.area}**: ${alternatives}`);
    });
  }

  parsed.sections.forEach((section) => {
    lines.push('', `### ${section.title}`);
    if (section.type === 'table') {
      lines.push(`| ${section.columns.join(' | ')} |`);
      lines.push(`| ${section.columns.map(() => '---').join(' | ')} |`);
      section.rows.forEach((row) => {
        lines.push(`| ${row.join(' | ')} |`);
      });
    } else {
      section.items.forEach((item) => {
        lines.push(
          item.description
            ? `- **${item.title}**: ${item.description}`
            : `- ${item.title}`,
        );
      });
    }
  });

  if (parsed.risks.length > 0) {
    lines.push('', '### Risks');
    parsed.risks.forEach((risk) => {
      const severity = risk.severity ? ` [${risk.severity}]` : '';
      const description = risk.description ? `: ${risk.description}` : '';
      lines.push(`- **${risk.title}**${severity}${description}`);
    });
  }

  return lines.join('\n');
}

// Builds the API conversation for a given request.
//
// - Single mode (modelFilter === null): every user turn is included.
//   For historical compare pairs, only the FIRST assistant response of
//   each pair is kept, so the model never sees two assistant turns in a
//   row.
// - Compare mode (modelFilter set): the model sees every user turn and
//   only its OWN historical assistant responses. This keeps each
//   model's context self-consistent across turns.
//
// In both modes the raw assistant JSON is normalized to a clean
// human-readable form before being placed into the conversation.
//
// Adaptive planning: the optional preferenceBlock argument is appended
// to the system prompt when it is a non-empty string. It is produced by
// utils/preferences.ts from the user's thumbs up / thumbs down history
// and is only emitted once the profile crosses its minimum-signal
// threshold. When it is null or empty, the effective prompt is exactly
// the raw systemPrompt - no behavioral change for the first requests
// of a session.
export function buildConversation(
  messages: UIMessage[],
  systemPrompt: string,
  newUserText: string,
  modelFilter: string | null,
  preferenceBlock?: string | null,
): ChatApiMessage[] {
  const effectivePrompt =
    preferenceBlock && preferenceBlock.length > 0
      ? `${systemPrompt}\n\n${preferenceBlock}`
      : systemPrompt;

  const seenPairs = new Set<string>();
  const turns: ChatApiMessage[] = [];

  for (const message of messages) {
    if (message.role === 'user') {
      turns.push({ role: 'user', content: message.content });
      continue;
    }

    if (modelFilter !== null) {
      // Compare mode: keep only this model's prior assistant responses.
      if (message.modelId === modelFilter) {
        turns.push({
          role: 'assistant',
          content: normalizeAssistantContentForHistory(message.content),
        });
      }
      continue;
    }

    // Single mode: collapse historical compare pairs to a single
    // assistant turn. The first message of each pair wins.
    if (message.comparePairId) {
      if (seenPairs.has(message.comparePairId)) {
        continue;
      }
      seenPairs.add(message.comparePairId);
    }
    turns.push({
      role: 'assistant',
      content: normalizeAssistantContentForHistory(message.content),
    });
  }

  return [
    { role: 'system', content: effectivePrompt },
    ...turns,
    { role: 'user', content: newUserText },
  ];
}

// Groups the flat rendered-messages list into visual rows. Consecutive
// assistant messages that share a comparePairId are merged into a
// single row with two sides. Everything else becomes a single-side row.
export function groupIntoRows(entries: RenderedMessage[]): RenderRow[] {
  const rows: RenderRow[] = [];
  let index = 0;

  while (index < entries.length) {
    const current = entries[index];
    const pairId = current.message.comparePairId;

    if (current.message.role === 'assistant' && pairId) {
      const sides: RenderedMessage[] = [];
      while (
        index < entries.length &&
        entries[index].message.comparePairId === pairId
      ) {
        sides.push(entries[index]);
        index += 1;
      }
      rows.push({ key: pairId, sides });
      continue;
    }

    rows.push({ key: current.message.id, sides: [current] });
    index += 1;
  }

  return rows;
}