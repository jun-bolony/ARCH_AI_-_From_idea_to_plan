// frontend/src/components/chat/HighlightedText.tsx
//
// Renders plain text with the current search query highlighted inline.
// Used wherever the source of truth is a plain string field (plan
// summary bullets, stack options, dynamic sections, risks, user
// message content) rather than a Markdown AST.
//
// Every <mark> carries:
//   - data-search-match="true"  -- the DOM marker queried by ChatPage
//   - data-message-id           -- which message the match belongs to
//
// No local per-match id is emitted: the ChatPage navigator uses the
// global DOM order (document order of querySelectorAll) to address the
// current match, so no local indexing is required at this layer.
//
// The component is memoized so unrelated ChatPage re-renders do not
// touch the DOM.

import { Fragment, memo } from 'react';
import type { ReactNode } from 'react';
import { splitWithMatches } from '../../utils/searchHighlight';

interface HighlightedTextProps {
  text: string;
  query: string;
  messageId: string;
}

function HighlightedTextComponent({
  text,
  query,
  messageId,
}: HighlightedTextProps): ReactNode {
  const parts = splitWithMatches(text, query);
  if (!parts.some((part) => part.isMatch)) {
    return <>{text}</>;
  }
  return (
    <>
      {parts.map((part, idx) =>
        part.isMatch ? (
          <mark
            key={idx}
            data-search-match="true"
            data-message-id={messageId}
          >
            {part.text}
          </mark>
        ) : (
          <Fragment key={idx}>{part.text}</Fragment>
        ),
      )}
    </>
  );
}

const HighlightedText = memo(HighlightedTextComponent);
export default HighlightedText;