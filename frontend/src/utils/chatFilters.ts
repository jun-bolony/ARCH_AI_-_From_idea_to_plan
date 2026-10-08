// frontend/src/utils/chatFilters.ts
//
// Pure helpers for the chat filter sidebar.
//
// The filter sidebar is a purely visual tool: it hides feed rows
// without touching UIMessage[], sessionStorage, or the conversation
// that is sent to the API. Filters are computed over "conversation
// turns" - a turn is one user message plus all assistant messages
// that belong to it. This grouping is what guarantees that hiding a
// turn hides both the request and every response that belongs to it.
//
// The module is non-React, deterministic and side-effect free.
//
// Filter categories supported:
//   - feedback: 'any' | 'liked' | 'disliked' | 'unrated'
//   - models: array of model ids; empty array means "all models"
//   - mode: 'any' | 'single' | 'compare'
//   - minTokens / maxTokens: inclusive bounds on the total tokens
//     consumed by every assistant reply in the turn (turns without any
//     metrics never match when a token bound is set)
//   - minLatency / maxLatency: inclusive bounds on the MAX latency of
//     the assistant replies in the turn, in milliseconds. Max (rather
//     than sum) is used because compare-mode replies stream in
//     parallel: the wall-clock wait for a turn is the slowest reply,
//     not the sum of both.
//   - integrity: 'any' | 'complete' | 'orphaned'
//       'complete'  -> a turn with both a user request and at least
//                      one assistant reply that arrived together
//       'orphaned'  -> a turn that lost its pair, i.e. either a user
//                      request with no reply, or a reply whose user
//                      request no longer exists
//   - kind: 'any' | 'plan' | 'answer'
//       'plan'   -> a turn that contains at least one assistant reply
//                   that parsed as a "plan" response
//       'answer' -> a turn that contains at least one assistant reply
//                   that parsed as an "answer" response
//     Kind is derived from the caller-supplied parsedKinds map (built
//     from ChatPage's parse cache), so this module never parses raw
//     assistant content itself.
//
// Orphaned turns are FROZEN. The single hardest requirement of this
// module is that once an element has lost its pair, it must remain
// orphaned forever, under any sequence of subsequent deletions. This
// cannot be derived from array adjacency alone: a user message that
// appears immediately above a stray assistant does not, by itself,
// prove that the assistant was ever that user's reply.
//
// The signal we rely on is the message timestamp. In ChatPage.send,
// the user message and its assistant placeholder(s) are created in
// the same synchronous block, so a legitimate pair is separated by at
// most a few milliseconds (usually exactly 0). Any assistant whose
// timestamp is more than MAX_TURN_JOIN_GAP_MS away from a candidate
// user message cannot have been that user's reply: it must belong to
// a later turn whose user message has since been deleted. Such an
// assistant starts a fresh orphaned turn and never joins the earlier
// user turn.
//
// Because the gap check is applied on every rebuild, orphaning is
// permanent: as soon as a deletion has inserted a real time gap
// between two elements, no subsequent edit of the list can bring them
// back together.
//
// A second, orthogonal guard also remains in place: a user turn may
// not accept an assistant whose non-null comparePairId contradicts
// the pair ids already collected in the turn. This covers the case
// where two different compare pairs get merged by adjacency even
// though their timestamps happened to be close.

import type { UIMessage } from '../types/chat';

export type FeedbackFilter = 'any' | 'liked' | 'disliked' | 'unrated';

export type ModeFilter = 'any' | 'single' | 'compare';

export type IntegrityFilter = 'any' | 'complete' | 'orphaned';

export type KindFilter = 'any' | 'plan' | 'answer';

export interface ChatFilters {
  feedback: FeedbackFilter;
  models: string[];
  mode: ModeFilter;
  minTokens: number | null;
  maxTokens: number | null;
  minLatency: number | null;
  maxLatency: number | null;
  integrity: IntegrityFilter;
  kind: KindFilter;
}

// Fresh default filter set. Callers must clone this object before
// mutating; the constant itself is never modified in place.
export const DEFAULT_FILTERS: ChatFilters = {
  feedback: 'any',
  models: [],
  mode: 'any',
  minTokens: null,
  maxTokens: null,
  minLatency: null,
  maxLatency: null,
  integrity: 'any',
  kind: 'any',
};

// Maximum allowed time gap, in milliseconds, between a user message
// and an assistant message for them to be considered part of the
// same conversation turn. ChatPage creates the assistant placeholder
// in the same synchronous block as the user message, so a legitimate
// pair is separated by at most a few milliseconds. Any larger gap
// means the assistant belongs to a later turn whose user message has
// since been deleted: it must NOT be glued onto an earlier user
// message, and the earlier user message must stay orphaned.
//
// The threshold is deliberately generous (1000 ms is roughly a
// thousand times the expected gap) so that it is robust against
// clock granularity, but still far below any human-scale pause
// between a delete and a subsequent send.
const MAX_TURN_JOIN_GAP_MS = 1000;

// True when at least one filter differs from its default value. Used
// to skip the whole filtering pipeline when nothing is set, and to
// drive the badge count in the header.
export function isFiltersActive(filters: ChatFilters): boolean {
  return (
    filters.feedback !== 'any' ||
    filters.models.length > 0 ||
    filters.mode !== 'any' ||
    filters.minTokens !== null ||
    filters.maxTokens !== null ||
    filters.minLatency !== null ||
    filters.maxLatency !== null ||
    filters.integrity !== 'any' ||
    filters.kind !== 'any'
  );
}

// Counts the number of non-default filter groups. Used for the badge
// on the filter icon button in the ChatPage header.
export function countActiveFilters(filters: ChatFilters): number {
  let count = 0;
  if (filters.feedback !== 'any') {
    count += 1;
  }
  if (filters.models.length > 0) {
    count += 1;
  }
  if (filters.mode !== 'any') {
    count += 1;
  }
  if (filters.minTokens !== null) {
    count += 1;
  }
  if (filters.maxTokens !== null) {
    count += 1;
  }
  if (filters.minLatency !== null) {
    count += 1;
  }
  if (filters.maxLatency !== null) {
    count += 1;
  }
  if (filters.integrity !== 'any') {
    count += 1;
  }
  if (filters.kind !== 'any') {
    count += 1;
  }
  return count;
}

// The parsed kind of a single assistant message, as resolved by the
// caller's parse cache. 'null' means the message did not parse as a
// structured response (unparsed / still streaming / plain text).
export type ParsedMessageKind = 'plan' | 'answer' | null;

// A logical conversation turn. The id is stable for the lifetime of
// the message list: it is derived from the user message id when one
// is present, or from the first orphaned assistant message id
// otherwise (prefix "orphan-").
export interface ConversationTurn {
  id: string;
  userMessage: UIMessage | null;
  assistantMessages: UIMessage[];
  isCompare: boolean;
  isOrphanedAssistant: boolean;
  totalTokens: number;
  // Max latency (ms) across every assistant message in the turn that
  // carries metrics. null when no assistant in the turn has metrics.
  maxLatencyMs: number | null;
  // True when at least one assistant in the turn parsed as a plan.
  hasPlan: boolean;
  // True when at least one assistant in the turn parsed as an answer.
  hasAnswer: boolean;
}

// Builds the turn list from a flat message array.
//
// The optional parsedKinds map (messageId -> 'plan' | 'answer' | null)
// feeds the per-turn kind flags used by the kind filter. It is
// supplied by the caller (ChatPage builds it once from its parse
// cache) so this module never has to parse raw assistant content on
// its own.
//
// The algorithm walks the message list in order and maintains a
// single "current" turn:
//
//   - A user message always finalizes the previous turn and opens a
//     new turn that owns this user message.
//
//   - An assistant message normally extends the current turn when the
//     current turn owns a user message. It is refused (and instead
//     starts a fresh orphaned turn) in three situations:
//
//       (a) The time gap between the user message and the assistant
//           exceeds MAX_TURN_JOIN_GAP_MS. The assistant therefore
//           belongs to a later turn whose user message has since
//           been deleted. This is the guard that makes orphaning
//           permanent.
//
//       (b) The current turn already owns assistants with one
//           non-null comparePairId, and the new assistant carries a
//           DIFFERENT non-null comparePairId. The assistant belongs
//           to a different compare pair.
//
//       (c) The current turn is orphaned (no user message) and the
//           new assistant does NOT share the SAME non-null
//           comparePairId as the last assistant already inside the
//           turn. Two orphaned elements that were never part of the
//           same pair must never be glued into a new pair.
//
//   - An assistant with no current turn opens a fresh orphaned turn.
//
// A single-mode assistant (no comparePairId at all) can never be
// merged with a preceding orphaned assistant: the "same non-null
// comparePairId" predicate is false, so a new turn starts. This is
// the intended, conservative behavior - we never invent pairs that
// the user did not create.
export function computeConversationTurns(
  messages: UIMessage[],
  parsedKinds?: Map<string, ParsedMessageKind>,
): ConversationTurn[] {
  const turns: ConversationTurn[] = [];
  let current: ConversationTurn | null = null;

  const finalize = (): void => {
    if (!current) {
      return;
    }
    current.isCompare =
      current.assistantMessages.length > 1 ||
      current.assistantMessages.some((m) => Boolean(m.comparePairId));
    current.isOrphanedAssistant = current.userMessage === null;
    let tokens = 0;
    let maxLatency: number | null = null;
    let hasPlan = false;
    let hasAnswer = false;
    for (const assistant of current.assistantMessages) {
      if (assistant.metrics) {
        tokens += assistant.metrics.totalTokens;
        const lat = assistant.metrics.latencyMs;
        if (maxLatency === null || lat > maxLatency) {
          maxLatency = lat;
        }
      }
      if (parsedKinds) {
        const kind = parsedKinds.get(assistant.id);
        if (kind === 'plan') {
          hasPlan = true;
        } else if (kind === 'answer') {
          hasAnswer = true;
        }
      }
    }
    current.totalTokens = tokens;
    current.maxLatencyMs = maxLatency;
    current.hasPlan = hasPlan;
    current.hasAnswer = hasAnswer;
    turns.push(current);
    current = null;
  };

  const startOrphanedTurn = (message: UIMessage): void => {
    current = {
      id: `orphan-${message.id}`,
      userMessage: null,
      assistantMessages: [message],
      isCompare: false,
      isOrphanedAssistant: true,
      totalTokens: 0,
      maxLatencyMs: null,
      hasPlan: false,
      hasAnswer: false,
    };
  };

  for (const message of messages) {
    if (message.role === 'user') {
      finalize();
      current = {
        id: message.id,
        userMessage: message,
        assistantMessages: [],
        isCompare: false,
        isOrphanedAssistant: false,
        totalTokens: 0,
        maxLatencyMs: null,
        hasPlan: false,
        hasAnswer: false,
      };
      continue;
    }

    // Assistant message.
    if (!current) {
      startOrphanedTurn(message);
      continue;
    }

    if (current.userMessage !== null) {
      const user = current.userMessage;
      const gap = Math.abs(message.timestamp - user.timestamp);
      const withinTimeWindow = gap <= MAX_TURN_JOIN_GAP_MS;

      // (a) The assistant is too far in time from this user message.
      // The user message has lost its real reply (deleted) and this
      // assistant belongs to a later turn whose user message was also
      // deleted. Both sides stay orphaned.
      if (!withinTimeWindow) {
        finalize();
        startOrphanedTurn(message);
        continue;
      }

      // (b) The assistant carries a comparePairId that contradicts
      // the pair ids already collected in this turn. It cannot belong
      // here.
      const existingPairIds = new Set<string>();
      for (const assistant of current.assistantMessages) {
        if (assistant.comparePairId) {
          existingPairIds.add(assistant.comparePairId);
        }
      }
      const startsNewPair =
        Boolean(message.comparePairId) &&
        existingPairIds.size > 0 &&
        !existingPairIds.has(message.comparePairId as string);
      if (startsNewPair) {
        finalize();
        startOrphanedTurn(message);
        continue;
      }

      current.assistantMessages.push(message);
      continue;
    }

    // Current turn is orphaned (no user message). It may only be
    // extended by an assistant that shares the SAME non-null
    // comparePairId as the last assistant already inside it. Any
    // other assistant starts a fresh orphaned turn.
    const lastAssistant =
      current.assistantMessages[current.assistantMessages.length - 1];
    const sameAsLast =
      Boolean(message.comparePairId) &&
      lastAssistant !== undefined &&
      lastAssistant.comparePairId === message.comparePairId;
    if (!sameAsLast) {
      finalize();
      startOrphanedTurn(message);
      continue;
    }
    current.assistantMessages.push(message);
  }

  finalize();
  return turns;
}

// Returns the set of turn ids that should be visible under the given
// filter set. An empty set means "no turns match".
export function computeVisibleTurnIds(
  turns: ConversationTurn[],
  filters: ChatFilters,
): Set<string> {
  const visible = new Set<string>();
  for (const turn of turns) {
    if (turnMatchesFilters(turn, filters)) {
      visible.add(turn.id);
    }
  }
  return visible;
}

// Builds a flat map from message id to owning turn id. Used to
// translate the turn-level visibility decision back into a per-row
// decision in ChatPage.
export function mapMessagesToTurns(
  turns: ConversationTurn[],
): Map<string, string> {
  const map = new Map<string, string>();
  for (const turn of turns) {
    if (turn.userMessage) {
      map.set(turn.userMessage.id, turn.id);
    }
    for (const assistant of turn.assistantMessages) {
      map.set(assistant.id, turn.id);
    }
  }
  return map;
}

function turnMatchesFilters(
  turn: ConversationTurn,
  filters: ChatFilters,
): boolean {
  if (!turnMatchesFeedback(turn, filters.feedback)) {
    return false;
  }
  if (!turnMatchesModels(turn, filters.models)) {
    return false;
  }
  if (!turnMatchesMode(turn, filters.mode)) {
    return false;
  }
  if (!turnMatchesTokens(turn, filters.minTokens, filters.maxTokens)) {
    return false;
  }
  if (!turnMatchesLatency(turn, filters.minLatency, filters.maxLatency)) {
    return false;
  }
  if (!turnMatchesIntegrity(turn, filters.integrity)) {
    return false;
  }
  if (!turnMatchesKind(turn, filters.kind)) {
    return false;
  }
  return true;
}

function turnMatchesFeedback(
  turn: ConversationTurn,
  filter: FeedbackFilter,
): boolean {
  if (filter === 'any') {
    return true;
  }
  if (turn.assistantMessages.length === 0) {
    return false;
  }
  return turn.assistantMessages.some((m) => {
    if (filter === 'liked') {
      return m.feedback === 'saved';
    }
    if (filter === 'disliked') {
      return m.feedback === 'dismissed';
    }
    // 'unrated'
    return !m.feedback;
  });
}

function turnMatchesModels(
  turn: ConversationTurn,
  models: string[],
): boolean {
  if (models.length === 0) {
    return true;
  }
  return turn.assistantMessages.some(
    (m) => m.modelId !== undefined && models.includes(m.modelId),
  );
}

function turnMatchesMode(turn: ConversationTurn, mode: ModeFilter): boolean {
  if (mode === 'any') {
    return true;
  }
  if (mode === 'compare') {
    return turn.isCompare;
  }
  return !turn.isCompare;
}

function turnMatchesTokens(
  turn: ConversationTurn,
  minTokens: number | null,
  maxTokens: number | null,
): boolean {
  if (minTokens === null && maxTokens === null) {
    return true;
  }
  if (turn.assistantMessages.length === 0) {
    return false;
  }
  const hasMetrics = turn.assistantMessages.some((m) => Boolean(m.metrics));
  if (!hasMetrics) {
    return false;
  }
  if (minTokens !== null && turn.totalTokens < minTokens) {
    return false;
  }
  if (maxTokens !== null && turn.totalTokens > maxTokens) {
    return false;
  }
  return true;
}

function turnMatchesLatency(
  turn: ConversationTurn,
  minLatency: number | null,
  maxLatency: number | null,
): boolean {
  if (minLatency === null && maxLatency === null) {
    return true;
  }
  if (turn.maxLatencyMs === null) {
    return false;
  }
  if (minLatency !== null && turn.maxLatencyMs < minLatency) {
    return false;
  }
  if (maxLatency !== null && turn.maxLatencyMs > maxLatency) {
    return false;
  }
  return true;
}

function turnMatchesIntegrity(
  turn: ConversationTurn,
  filter: IntegrityFilter,
): boolean {
  if (filter === 'any') {
    return true;
  }
  if (filter === 'complete') {
    return turn.userMessage !== null && turn.assistantMessages.length > 0;
  }
  // 'orphaned' matches both directions of an incomplete turn:
  //   - a user request that never received an assistant reply
  //   - an assistant reply whose user request no longer exists
  return turn.userMessage === null || turn.assistantMessages.length === 0;
}

function turnMatchesKind(turn: ConversationTurn, filter: KindFilter): boolean {
  if (filter === 'any') {
    return true;
  }
  if (filter === 'plan') {
    return turn.hasPlan;
  }
  if (filter === 'answer') {
    return turn.hasAnswer;
  }
  return true;
}