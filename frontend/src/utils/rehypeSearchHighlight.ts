// frontend/src/utils/rehypeSearchHighlight.ts
//
// Rehype plugin that walks a HAST tree and wraps every text node match
// of the current search query in a <mark> element carrying
// data-search-match="true" and data-message-id. Code and pre subtrees
// are skipped, mirroring the behavior of the browser's built-in
// Ctrl+F (which finds matches but does not affect syntax-highlighted
// code).
//
// The plugin is idempotent per render pass: it only runs on the tree
// that ReactMarkdown produces for one specific message, and the caller
// (MarkdownContent) only enables the plugin when a query is active.

import { visit, SKIP } from 'unist-util-visit';
import { splitWithMatches } from './searchHighlight';

interface Options {
  query: string;
  messageId: string;
}

// Minimal HAST node shape used by this plugin. The full type tree lives
// in @types/hast (transitive); declaring locally keeps this module free
// of a direct dependency on that package.
interface HastNode {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

export function rehypeSearchHighlight(options: Options) {
  const { query, messageId } = options;
  const trimmed = query.trim();

  if (!trimmed) {
    // No-op transformer: react-markdown expects a function even when
    // the plugin has nothing to do.
    return () => {
      // Intentionally empty.
    };
  }

  return (tree: HastNode): void => {
    visit(tree as never, (node: never, index: number | null, parent: never) => {
      const hastNode = node as unknown as HastNode;

      // Skip code and pre subtrees entirely: matches inside code blocks
      // would be visually noisy and could interfere with copy/paste.
      if (
        hastNode.type === 'element' &&
        (hastNode.tagName === 'code' || hastNode.tagName === 'pre')
      ) {
        return SKIP;
      }

      if (
        hastNode.type !== 'text' ||
        typeof hastNode.value !== 'string' ||
        parent === null ||
        index === null ||
        index === undefined
      ) {
        return undefined;
      }

      const parts = splitWithMatches(hastNode.value, trimmed);
      if (!parts.some((part) => part.isMatch)) {
        return undefined;
      }

      const parentNode = parent as unknown as HastNode;
      if (!parentNode.children) {
        return undefined;
      }

      const replacements: HastNode[] = parts.map((part) => {
        if (part.isMatch) {
          return {
            type: 'element',
            tagName: 'mark',
            properties: {
              'data-search-match': 'true',
              'data-message-id': messageId,
            },
            children: [{ type: 'text', value: part.text }],
          };
        }
        return { type: 'text', value: part.text };
      });

      parentNode.children.splice(index, 1, ...replacements);

      // Continue past the replacements; do not re-visit them.
      return [SKIP, index + replacements.length];
    });
  };
}