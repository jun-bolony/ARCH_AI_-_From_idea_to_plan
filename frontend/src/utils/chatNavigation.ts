// frontend/src/utils/chatNavigation.ts
//
// Pure helpers for the left-hand navigation rail (DeepSeek-style).
// Mirrors the layering of chatFilters.ts: no React, no DOM, no side
// effects. The rail component only renders what this module produces.
//
// Concept:
//   - A "request" anchor corresponds to one conversation turn that
//     has a user message. Lone user messages (a request with no
//     assistant reply yet) are still classified as requests, per the
//     product requirement.
//   - An "orphaned answer" anchor corresponds to a conversation turn
//     that has NO user message but does have one or more assistant
//     responses. This happens after the user deletes a request while
//     keeping its reply (or replies), including both halves of a
//     compare pair whose request was removed.
//
// Anchors are built from the same visible-turn set that drives the
// feed, so the rail length always matches what the user actually
// sees after sidebar filters have been applied.

import type { UIMessage } from '../types/chat';

// The kind of an anchor. Kept as a discriminated union so the rail
// component can render different markers for requests and orphaned
// answers.
export type NavAnchorKind = 'request' | 'orphanedAnswer';

export interface NavAnchor {
  // DOM id of the row element that should be scrolled into view. The
  // row components place this id on their outer Box, so the rail can
  // call document.getElementById(anchor.id) directly.
  id: string;
  // Discriminator for the visual marker.
  kind: NavAnchorKind;
  // The id of the message whose row the rail should scroll to. For a
  // request anchor this is the user message id; for an orphaned answer
  // it is the id of the first assistant response in the orphaned turn.
  messageId: string;
  // The turn this anchor belongs to. Preserved for debugging and
  // future features; not used for rendering.
  turnId: string;
  // Human readable preview: the first ~60 characters of the request,
  // or "Orphaned answer #N" for orphaned turns.
  label: string;
  // For 'orphanedAnswer' anchors, the 1-based index among orphaned
  // turns in the session, matching the order in which they appear.
  orphanIndex?: number;
}

// Maximum number of characters in a request preview label. Longer
// requests are truncated with an ellipsis. Tuned so the tooltip stays
// readable on a narrow rail.
const MAX_PREVIEW_LENGTH = 60;

// Renders the tooltip label for a user message. Collapses all
// whitespace to a single space so multi-line prompts display cleanly.
function previewText(content: string): string {
  const collapsed = content.replace(/\s+/g, ' ').trim();
  if (collapsed.length === 0) {
    return '';
  }
  if (collapsed.length <= MAX_PREVIEW_LENGTH) {
    return collapsed;
  }
  return `${collapsed.slice(0, MAX_PREVIEW_LENGTH - 1)}…`;
}

// The DOM id that the row components place on their outer Box for a
// given message. Centralized so the rail and the row components cannot
// drift apart: both sides import this function.
export function anchorDomId(messageId: string): string {
  return `chat-anchor-${messageId}`;
}

// Builds the ordered list of anchors for the rail.
//
// Inputs:
//   - messages: the full message list, in chronological order.
//   - messageToTurnMap: messageId -> turnId, produced by
//     mapMessagesToTurns() from chatFilters.ts.
//   - visibleTurnIds: the set of turn ids that survived the sidebar
//     filters, or null when no filter is active (all turns visible).
//
// The output preserves the chronological order of turns as they first
// appear in the message list. Orphaned answers receive a sequential
// 1-based orphanIndex that the rail renders as "Orphaned answer #N".
export function buildNavAnchors(
  messages: UIMessage[],
  messageToTurnMap: Map<string, string>,
  visibleTurnIds: Set<string> | null,
): NavAnchor[] {
  // Group messages by turn, preserving the order in which turns first
  // appear in the message list.
  const turnOrder: string[] = [];
  const turnMessages = new Map<string, UIMessage[]>();

  for (const message of messages) {
    const turnId = messageToTurnMap.get(message.id);
    if (!turnId) {
      // A message with no turn mapping (should not happen in practice)
      // is skipped rather than producing a broken anchor.
      continue;
    }
    const bucket = turnMessages.get(turnId);
    if (bucket) {
      bucket.push(message);
    } else {
      turnMessages.set(turnId, [message]);
      turnOrder.push(turnId);
    }
  }

  const anchors: NavAnchor[] = [];
  let orphanCounter = 0;

  for (const turnId of turnOrder) {
    if (visibleTurnIds !== null && !visibleTurnIds.has(turnId)) {
      continue;
    }

    const bucket = turnMessages.get(turnId) ?? [];
    const userMessage = bucket.find((m) => m.role === 'user');
    const assistantMessages = bucket.filter((m) => m.role === 'assistant');

    if (userMessage) {
      // A turn that contains a user message is a request. Lone user
      // messages (no assistant reply yet) fall into the same branch,
      // as specified by the product requirement.
      const label = previewText(userMessage.content);
      anchors.push({
        id: anchorDomId(userMessage.id),
        kind: 'request',
        messageId: userMessage.id,
        turnId,
        label: label.length > 0 ? label : 'Empty request',
      });
      continue;
    }

    if (assistantMessages.length > 0) {
      // A turn with no user message but at least one assistant reply.
      // This is an orphaned answer; it gets a single anchor regardless
      // of how many assistant messages the turn contains (for example
      // both halves of a compare pair after the request was deleted).
      orphanCounter += 1;
      const first = assistantMessages[0];
      anchors.push({
        id: anchorDomId(first.id),
        kind: 'orphanedAnswer',
        messageId: first.id,
        turnId,
        label: `Orphaned answer #${orphanCounter}`,
        orphanIndex: orphanCounter,
      });
    }
  }

  return anchors;
}