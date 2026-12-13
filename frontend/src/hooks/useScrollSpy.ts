// frontend/src/hooks/useScrollSpy.ts
//
// Scroll-spy hook for the right-hand navigation rail. Reports which
// anchor is currently occupying the top of the visible feed area.
//
// Implementation notes:
//   - Uses onScroll + requestAnimationFrame rather than
//     IntersectionObserver. IntersectionObserver with a mid-band
//     rootMargin is unreliable for "which element is at the top"
//     semantics: after scrollIntoView({ block: 'start' }) the top
//     element sits above the band, so the observer reports the NEXT
//     element as active. The onScroll approach below anchors the
//     active state to the actual top of the feed and stays consistent
//     in both scroll directions.
//   - The active anchor is the LAST anchor whose top edge is at or
//     above (visibleTop + BAND_TOP_OFFSET_PX). visibleTop includes the
//     scroll-padding-top reserved for the overlaid navigation bar.
//     Because anchors are in feed order, the last such anchor is the
//     one currently occupying the top of the visible area.
//   - BAND_TOP_OFFSET_PX (16px) is deliberately larger than the
//     scroll-margin-top applied to row wrappers (8px), so a row that
//     was just scrolled to via scrollIntoView({ block: 'start' }) is
//     immediately recognized as active.
//   - rAF throttling coalesces bursts of scroll events (including the
//     many events emitted during a smooth scroll) into at most one
//     recomputation per animation frame.
//   - The hook is defensive: a missing root, an empty anchor list, or
//     a detached DOM node all result in a no-op with activeId staying
//     null (or falling back to the first anchor when the feed is at
//     the very top).
//   - v0.17.6: added a bottom-of-scroll special case. When the feed
//     is scrolled to (or within BOTTOM_THRESHOLD_PX of) the bottom,
//     the last anchor is reported as active regardless of its top
//     edge. Without this branch the last marker could never become
//     active: when the final turn is shorter than the scroll
//     viewport (which is the common case - a short answer or a
//     collapsed IdeaCard), its top edge never crosses the band top
//     at max scroll, so the previous anchor always won the loop.
//     The layout restructure in v0.16.4 (scrollbar moved to an outer
//     Box, input moved out of the scroll container) removed the
//     incidental "tail" content below the last turn that used to
//     mask the bug.

import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';

// Distance in pixels from the effective top edge of the feed at which
// an anchor is considered to be "at the top". The effective edge includes
// the scroll-padding-top reserved for the overlaid navigation bar. This
// offset must remain slightly larger than the row scroll margin (8px) so
// a row just reached via scrollIntoView({ block: 'start' }) is recognized.
const BAND_TOP_OFFSET_PX = 16;

// Distance from the bottom edge at which the feed is considered
// "scrolled to the bottom". Larger than the sub-pixel rounding error
// of smooth-scroll and integer scrollTop, so both settle inside the
// threshold. Also used as the minimum maxScrollTop required to enable
// the bottom-of-scroll special case, so an unscrollable feed keeps
// the original behavior.
const BOTTOM_THRESHOLD_PX = 24;

export function useScrollSpy(
  anchorIds: string[],
  rootRef: RefObject<HTMLElement | null>,
): string | null {
  const [activeId, setActiveId] = useState<string | null>(null);

  // Stable key for the anchor list. The array identity changes on every
  // render; the joined key changes only when the set of ids actually
  // changes, so the effect below is not re-run on unrelated renders.
  const anchorKey = anchorIds.join('|');

  // Reference to the pending animation frame. Only one rAF is scheduled
  // at a time, so a fast scroll cannot queue up dozens of recomputations.
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) {
      return;
    }

    if (anchorIds.length === 0) {
      setActiveId(null);
      return;
    }

    // Core computation: pick the last anchor whose top edge is at or
    // above the band top line. Anchors are in feed order, so the last
    // such anchor is the one currently occupying the top of the
    // visible area.
    const compute = (): void => {
      rafRef.current = null;

      // Bottom-of-scroll special case (v0.17.6). At max scroll the
      // last anchor's row stays below the band top whenever the last
      // turn is shorter than the scroll viewport - which is the
      // common case (a short answer or a collapsed IdeaCard). Without
      // this branch the previous anchor would be reported as active
      // even when the user is sitting at the very bottom, and
      // clicking the last marker (scrollIntoView clamps to
      // maxScrollTop) would also leave the previous marker lit.
      // Reporting the last anchor when the feed is within
      // BOTTOM_THRESHOLD_PX of the bottom matches the standard
      // DeepSeek / GitHub / Notion scroll-spy behavior and does not
      // affect the top or middle markers: for those, scrollTop stays
      // well above maxScrollTop - BOTTOM_THRESHOLD_PX and the
      // original band-based logic runs unchanged.
      const maxScrollTop = root.scrollHeight - root.clientHeight;
      const atBottom =
        maxScrollTop > BOTTOM_THRESHOLD_PX &&
        root.scrollTop >= maxScrollTop - BOTTOM_THRESHOLD_PX;

      if (atBottom) {
        setActiveId(anchorIds[anchorIds.length - 1] ?? null);
        return;
      }

      const rootRect = root.getBoundingClientRect();
      const scrollPaddingTop =
        Number.parseFloat(
          window
            .getComputedStyle(root)
            .getPropertyValue('scroll-padding-top'),
        ) || 0;
      const bandTopPx =
        rootRect.top + scrollPaddingTop + BAND_TOP_OFFSET_PX;

      let bestId: string | null = null;

      for (const id of anchorIds) {
        const el = document.getElementById(id);
        if (!el) {
          continue;
        }
        const elRect = el.getBoundingClientRect();
        if (elRect.top <= bandTopPx) {
          // This anchor is at or above the band top. It becomes the new
          // best candidate; any later anchor below the band top will
          // break out of the loop, so the last such anchor wins.
          bestId = id;
        } else {
          // Anchors are in feed order; once we encounter one below the
          // band top there is no need to look further.
          break;
        }
      }

      if (bestId === null) {
        // No anchor is above the band top: the feed is at the very top.
        // The first anchor is the active one.
        bestId = anchorIds[0] ?? null;
      }

      setActiveId(bestId);
    };

    const schedule = (): void => {
      if (rafRef.current !== null) {
        return;
      }
      rafRef.current = requestAnimationFrame(compute);
    };

    // Initial computation for the current scroll position.
    compute();

    root.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);

    return () => {
      root.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
    // anchorKey captures the identity of the anchor list without
    // depending on the array reference. rootRef is a stable ref object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anchorKey, rootRef]);

  return activeId;
}