// frontend/src/hooks/useScrolledUp.ts
//
// Tracks whether a scrollable container is scrolled away from its
// bottom edge. Used to drive the visibility of the scroll-to-bottom
// button in the message feed. The scroll listener is attached on mount
// and removed on unmount. The ref object itself is treated as stable
// (it comes from useRef in the parent), so the effect runs exactly once
// per container lifetime.

import { useEffect, useState } from 'react';
import type { RefObject } from 'react';

// Distance from the bottom (in pixels) within which the container is
// considered to be "at the bottom". A small positive value absorbs
// sub-pixel rounding, fractional device pixel ratios and the natural
// layout jitter produced by streamed content.
const BOTTOM_THRESHOLD_PX = 32;

export function useScrolledUp<T extends HTMLElement>(
  containerRef: RefObject<T | null>,
): boolean {
  const [isScrolledUp, setIsScrolledUp] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const update = (): void => {
      const distance =
        container.scrollHeight - container.scrollTop - container.clientHeight;
      setIsScrolledUp(distance > BOTTOM_THRESHOLD_PX);
    };

    update();
    container.addEventListener('scroll', update, { passive: true });
    return () => {
      container.removeEventListener('scroll', update);
    };
  }, [containerRef]);

  return isScrolledUp;
}