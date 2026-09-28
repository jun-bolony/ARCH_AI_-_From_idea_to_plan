// Streaming filter that removes <think>...</think> reasoning blocks
// emitted by some models (e.g. Qwen). Handles tags split across
// chunk boundaries while preserving incremental streaming of the
// surrounding text.
//
// The filter operates on StreamChunk items. Content chunks pass through
// the think-block state machine; usage chunks are forwarded unchanged
// (they always arrive after all content chunks, so the state machine is
// already in a safe state by then).

import type { StreamChunk } from '../types/chat';

const OPEN_TAG = '<think>';
const CLOSE_TAG = '</think>';

// Returns the length of the longest suffix of `buffer` that is a
// proper prefix of `tag` (i.e. a tag split across chunk boundaries).
// Returns 0 when no partial tag is present at the end of the buffer.
function partialTagSuffixLength(buffer: string, tag: string): number {
  const maxLen = Math.min(buffer.length, tag.length - 1);
  for (let len = maxLen; len > 0; len -= 1) {
    if (tag.startsWith(buffer.slice(buffer.length - len))) {
      return len;
    }
  }
  return 0;
}

export async function* stripThinkBlocks(
  source: AsyncGenerator<StreamChunk>
): AsyncGenerator<StreamChunk> {
  let buffer = '';
  let inThink = false;

  for await (const chunk of source) {
    if (chunk.type === 'usage') {
      // Usage chunks are not content and pass through the filter
      // untouched. Providers always emit them after the last content
      // chunk, so no buffered content can be pending at this point.
      yield chunk;
      continue;
    }

    buffer += chunk.text;

    // Drain the buffer as far as the current state allows.
    while (buffer.length > 0) {
      if (inThink) {
        const closeIdx = buffer.indexOf(CLOSE_TAG);
        if (closeIdx !== -1) {
          buffer = buffer.slice(closeIdx + CLOSE_TAG.length);
          inThink = false;
          continue;
        }

        // No complete close tag. Keep only a possible partial close
        // tag at the end; discard the rest (it is reasoning content).
        const partialLen = partialTagSuffixLength(buffer, CLOSE_TAG);
        buffer = partialLen > 0 ? buffer.slice(buffer.length - partialLen) : '';
        break;
      }

      const openIdx = buffer.indexOf(OPEN_TAG);
      if (openIdx !== -1) {
        if (openIdx > 0) {
          yield { type: 'content', text: buffer.slice(0, openIdx) };
        }
        buffer = buffer.slice(openIdx + OPEN_TAG.length);
        inThink = true;
        continue;
      }

      // No complete open tag. Yield the safe prefix and keep only a
      // possible partial open tag at the end for the next iteration.
      const partialLen = partialTagSuffixLength(buffer, OPEN_TAG);
      const safe =
        partialLen > 0 ? buffer.slice(0, buffer.length - partialLen) : buffer;
      if (safe) {
        yield { type: 'content', text: safe };
      }
      buffer = partialLen > 0 ? buffer.slice(buffer.length - partialLen) : '';
      break;
    }
  }

  // Flush any remaining text when the stream ends outside a think block.
  // A leftover partial tag prefix (malformed model output) is dropped.
  if (!inThink && buffer) {
    yield { type: 'content', text: buffer };
  }
}