// frontend/src/utils/importFormats.ts
//
// Parsers for session files produced by utils/exportFormats.ts. Two
// formats are supported:
//
//   - JSON     (sessionToJson): lossless backup. Every UIMessage field
//              is preserved, including metrics, feedback, modelId,
//              comparePairId and timestamp. Validated through the same
//              isUIMessage type-guard that guards sessionStorage.
//
//   - Markdown (sessionToMarkdown): lossy, context-only import. Only
//              the role (user / assistant) and the text body of each
//              turn are recovered. Structured plan cards, metrics,
//              compare pairs and model labels are NOT restored.
//              The restored assistant text is still valid context for
//              the model, because the normalized history path already
//              accepts plain Markdown.
//
// This module is pure: no React, no DOM, no side effects. It only
// converts text to UIMessage[].
//
// Design decisions:
//   - No reverse parsers for planToSql / planToOpenApi / planToMermaid
//     / planToReadme. Those are terminal artifacts, not sessions.
//   - No attempt to rebuild ProjectPlan from the Markdown rendering
//     produced by planToMarkdown. Such a reverse parser would be
//     fragile and would drift from the forward one.
//   - No regex extraction of _Latency..._ / _Feedback..._ lines. The
//     information is not worth the fragility; users who need a lossless
//     backup use the JSON export.

import type { UIMessage } from '../types/chat';
import { isUIMessage } from './sessionStorage';
import { generateId } from '../pages/chatPageHelpers';

// Hard cap on the size of the imported file. JSON.parse on a very large
// payload blocks the main thread; 5 MB is well beyond any realistic
// session backup produced by this app and keeps the UI responsive.
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

// Fidelity level of an imported session.
//   'json'     - lossless: all UIMessage fields restored.
//   'markdown' - lossy:   only role and text content restored.
export type ImportFidelity = 'json' | 'markdown';

export interface ImportResult {
  messages: UIMessage[];
  fidelity: ImportFidelity;
  // Non-fatal notes that the UI may surface to the user, such as the
  // number of entries skipped during validation, or the lossy-nature
  // reminder for Markdown imports. Empty when there is nothing to say.
  warnings: string[];
}

// Attempts to parse a JSON session backup produced by sessionToJson.
// Returns null when the payload is too large, malformed, not an array,
// or contains no valid UIMessage entries.
export function parseSessionJson(text: string): ImportResult | null {
  if (text.length > MAX_IMPORT_BYTES) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }

  if (!Array.isArray(parsed)) {
    return null;
  }

  const messages: UIMessage[] = [];
  let skipped = 0;
  for (const entry of parsed) {
    if (isUIMessage(entry)) {
      messages.push(entry);
    } else {
      skipped += 1;
    }
  }

  if (messages.length === 0) {
    return null;
  }

  const warnings: string[] = [];
  if (skipped > 0) {
    warnings.push(
      `${skipped} message${skipped === 1 ? ' was' : 's were'} skipped because of invalid data.`,
    );
  }

  return { messages, fidelity: 'json', warnings };
}

// Matches the top-level section headers emitted by sessionToMarkdown.
// The regex is anchored to the line and only recognizes h2 headers with
// the exact role labels; h3 headers inside a plan body ("### Summary",
// etc.) are not matched.
const HEADER_PATTERN = /^## (User|Assistant)\s*$/gm;

// Matches the italic metadata lines that sessionToMarkdown appends
// below an assistant response when metrics or feedback are present.
// The pattern is intentionally narrow: it must start with an underscore,
// start with one of the two known keywords, and end with an underscore.
const METADATA_LINE_PATTERN = /^_(Latency|Feedback)\b[^_]*_$/;

// Removes trailing metadata lines from an assistant body. The scan runs
// from the end of the body and stops at the first line that is neither
// blank nor a metadata line.
function stripTrailingMetadataLines(text: string): string {
  const lines = text.split('\n');
  while (lines.length > 0) {
    const last = lines[lines.length - 1].trim();
    if (last === '') {
      lines.pop();
      continue;
    }
    if (METADATA_LINE_PATTERN.test(last)) {
      lines.pop();
      continue;
    }
    break;
  }
  return lines.join('\n').trim();
}

// Attempts to parse a Markdown session export produced by
// sessionToMarkdown. Returns null when the payload is too large, has no
// recognizable role headers, or contains no non-empty bodies.
//
// Timestamps are regenerated sequentially starting from Date.now() with
// a one-millisecond step. This is required by the turn-joining rule in
// utils/chatFilters.ts (MAX_TURN_JOIN_GAP_MS = 1000): a user message and
// its assistant reply must sit within one second of each other to form
// a single turn.
export function parseSessionMarkdown(text: string): ImportResult | null {
  if (text.length > MAX_IMPORT_BYTES) {
    return null;
  }

  // Collect every role header together with the position where its
  // body starts and the position where the next header begins.
  interface HeaderMatch {
    role: 'user' | 'assistant';
    bodyStart: number;
    nextStart: number;
  }

  const headers: HeaderMatch[] = [];
  HEADER_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null;
  let previous: HeaderMatch | null = null;

  while ((match = HEADER_PATTERN.exec(text)) !== null) {
    const role = match[1] === 'User' ? 'user' : 'assistant';
    const bodyStart = match.index + match[0].length;

    if (previous) {
      previous.nextStart = match.index;
    }
    const current: HeaderMatch = {
      role,
      bodyStart,
      nextStart: text.length,
    };
    headers.push(current);
    previous = current;
  }

  if (headers.length === 0) {
    return null;
  }

  const baseTimestamp = Date.now();
  const messages: UIMessage[] = [];

  for (const header of headers) {
    const rawBody = text.slice(header.bodyStart, header.nextStart);
    const body =
      header.role === 'assistant'
        ? stripTrailingMetadataLines(rawBody)
        : rawBody.trim();
    if (!body) {
      continue;
    }

    messages.push({
      id: generateId(),
      role: header.role,
      content: body,
      timestamp: baseTimestamp + messages.length,
    });
  }

  if (messages.length === 0) {
    return null;
  }

  return {
    messages,
    fidelity: 'markdown',
    warnings: [
      'Markdown import restores text context only. Structured plan cards, metrics, compare pairs and model labels are not restored. Use JSON for a full backup.',
    ],
  };
}