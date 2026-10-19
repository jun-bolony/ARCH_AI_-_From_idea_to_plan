// frontend/src/utils/searchHighlight.ts
//
// Pure helpers for search highlighting. No DOM, no React, no side
// effects. Used by both the rehype plugin (for Markdown rendering) and
// the HighlightedText component (for structured plan fields).
//
// The split logic follows the standard Ctrl+F model:
//   - Case-insensitive substring matching.
//   - Matches do not cross element boundaries (a match inside a bold
//     segment is highlighted only inside that segment). This is the
//     same limitation as the browser's built-in find.
//   - Regex-special characters in the query are escaped literally.

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export interface TextPart {
  text: string;
  isMatch: boolean;
}

// Splits a text string into ordered parts, marking the ones that match
// the query. Returns a single non-matching part when the query is empty
// or yields no matches, so callers can short-circuit cheaply.
export function splitWithMatches(text: string, query: string): TextPart[] {
  const trimmed = query.trim();
  if (!trimmed || text.length === 0) {
    return [{ text, isMatch: false }];
  }

  const regex = new RegExp(escapeRegExp(trimmed), 'gi');
  const parts: TextPart[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ text: text.slice(lastIndex, match.index), isMatch: false });
    }
    parts.push({ text: match[0], isMatch: true });
    lastIndex = match.index + match[0].length;
    if (match[0].length === 0) {
      // Defensive guard against a zero-length pattern causing an
      // infinite loop. Should never trigger with a trimmed non-empty
      // query, but keep it for safety.
      regex.lastIndex += 1;
    }
  }

  if (lastIndex < text.length) {
    parts.push({ text: text.slice(lastIndex), isMatch: false });
  }

  if (parts.length === 0) {
    return [{ text, isMatch: false }];
  }
  return parts;
}