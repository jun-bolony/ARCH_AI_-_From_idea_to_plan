// frontend/src/utils/preferences.ts
//
// Derives a lightweight preference profile from the user's thumbs
// up / thumbs down feedback and formats it as a compact directive block
// that can be appended to the system prompt of the next request.
//
// Design goals:
//   - Pure, side-effect free, zero new storage keys. The profile is
//     recomputed from the in-memory UIMessage[] on every send, so it
//     automatically follows Clear history, message deletion, and
//     sessionStorage restoration.
//   - Non-intrusive: the block is not emitted until a small threshold
//     of feedback has accumulated, so the very first requests behave
//     exactly as before.
//   - No few-shot examples. The block is a short natural-language
//     directive, not a sample of an assistant response. Injecting raw
//     JSON examples back into the prompt would fight the history
//     normalization introduced in v0.7.0 and would raise the risk of
//     schema drift on small free-tier models.
//
// The internal MessageFeedback values stay 'saved' | 'dismissed' so
// that persisted history from v0.9.0 is read correctly. The UI maps
// them to thumbs up (saved) and thumbs down (dismissed).

import { parseProjectResponse } from './parseProjectPlan';
import type { ProjectPlan, UIMessage } from '../types/chat';

export interface PreferenceProfile {
  likedCount: number;
  dislikedCount: number;
  ratedCount: number;
  avgSummaryBullets: number | null;
  avgSections: number | null;
  avgRisks: number | null;
  preferDetailed: boolean;
  ready: boolean;
}

// Minimum signal thresholds. Both must hold before a preference block
// is emitted. One thumbs-up is noise, not a preference.
const MIN_LIKED = 2;
const MIN_TOTAL_RATED = 3;

function average(values: number[]): number | null {
  if (values.length === 0) {
    return null;
  }
  let sum = 0;
  for (const value of values) {
    sum += value;
  }
  return sum / values.length;
}

// Counts liked / disliked responses, collects the parsed "plan"
// responses among them, and derives simple structural aggregates.
// Non-plan responses (kind === 'answer') contribute to the liked /
// disliked tally but not to the structural averages, because the
// concept of "summary bullets" or "sections" does not apply to them.
export function computePreferenceProfile(
  messages: UIMessage[],
): PreferenceProfile {
  const likedPlans: ProjectPlan[] = [];
  const dislikedPlans: ProjectPlan[] = [];
  let likedCount = 0;
  let dislikedCount = 0;

  for (const message of messages) {
    if (message.role !== 'assistant') {
      continue;
    }
    if (message.feedback !== 'saved' && message.feedback !== 'dismissed') {
      continue;
    }

    const isLiked = message.feedback === 'saved';
    if (isLiked) {
      likedCount += 1;
    } else {
      dislikedCount += 1;
    }

    const parsed = parseProjectResponse(message.content);
    if (parsed?.kind !== 'plan') {
      continue;
    }

    if (isLiked) {
      likedPlans.push(parsed);
    } else {
      dislikedPlans.push(parsed);
    }
  }

  const ratedCount = likedCount + dislikedCount;

  const detailOf = (plan: ProjectPlan): number =>
    plan.summary.length + plan.sections.length + plan.risks.length;

  const avgLikedDetail = average(likedPlans.map(detailOf));
  const avgDislikedDetail = average(dislikedPlans.map(detailOf));

  // preferDetailed requires actual contrast: at least one disliked plan
  // must exist and the liked average must be strictly higher. Without
  // dislikes the direction is unknowable and we stay silent on it.
  const preferDetailed =
    avgLikedDetail !== null &&
    avgDislikedDetail !== null &&
    avgLikedDetail > avgDislikedDetail;

  const ready = likedCount >= MIN_LIKED && ratedCount >= MIN_TOTAL_RATED;

  return {
    likedCount,
    dislikedCount,
    ratedCount,
    avgSummaryBullets: average(likedPlans.map((p) => p.summary.length)),
    avgSections: average(likedPlans.map((p) => p.sections.length)),
    avgRisks: average(likedPlans.map((p) => p.risks.length)),
    preferDetailed,
    ready,
  };
}

// Renders the profile as a short directive block that can be appended
// to the system prompt. Returns null while the profile is not ready.
//
// The final "Do not mention them in your output." line is mandatory:
// without it the smaller free-tier models tend to narrate the
// preferences inside the summary bullets of their response.
export function formatPreferenceBlock(
  profile: PreferenceProfile,
): string | null {
  if (!profile.ready) {
    return null;
  }

  const lines: string[] = [
    'USER PREFERENCE SIGNALS (from thumbs up/down in this session):',
    `- Feedback so far: ${profile.likedCount} liked, ${profile.dislikedCount} disliked.`,
  ];

  if (profile.avgSummaryBullets !== null) {
    lines.push(
      `- Liked plans average ${profile.avgSummaryBullets.toFixed(1)} summary bullets.`,
    );
  }
  if (profile.avgSections !== null) {
    lines.push(
      `- Liked plans average ${profile.avgSections.toFixed(1)} dynamic sections.`,
    );
  }
  if (profile.avgRisks !== null) {
    lines.push(
      `- Liked plans average ${profile.avgRisks.toFixed(1)} risk entries.`,
    );
  }

  if (profile.preferDetailed) {
    lines.push('- The user prefers more detailed plans over shorter ones.');
  }

  lines.push('Apply these preferences. Do not mention them in your output.');

  return lines.join('\n');
}