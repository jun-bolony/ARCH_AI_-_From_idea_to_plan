import { useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';

interface ExpandedLabelWidthRefs {
  containerRef: RefObject<HTMLDivElement | null>;
  measurementRef: RefObject<HTMLSpanElement | null>;
  referenceRef: RefObject<HTMLSpanElement | null>;
}

/** Measures the extra width required by a localized label over its English baseline. */
export function useExpandedLabelWidth(
  label: string,
  referenceLabel: string,
  englishWidth: number,
  enabled = true,
): ExpandedLabelWidthRefs {
  const containerRef = useRef<HTMLDivElement>(null);
  const measurementRef = useRef<HTMLSpanElement>(null);
  const referenceRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    let isActive = true;

    const updateExpandedWidth = (): void => {
      const container = containerRef.current;
      if (!container) {
        return;
      }

      let expandedWidth = englishWidth;
      if (enabled) {
        const measurementElement = measurementRef.current;
        const referenceElement = referenceRef.current;
        if (measurementElement && referenceElement) {
          const localizedWidth = measurementElement.getBoundingClientRect().width;
          const referenceWidth = referenceElement.getBoundingClientRect().width;
          expandedWidth += Math.max(
            0,
            Math.ceil(localizedWidth - referenceWidth),
          );
        }
      }

      container.style.setProperty(
        '--sidebar-action-expanded-width',
        `${expandedWidth}px`,
      );
    };

    updateExpandedWidth();
    const fontsReady = document.fonts?.ready;
    if (fontsReady) {
      void fontsReady.then(() => {
        if (isActive) {
          updateExpandedWidth();
        }
      });
    }

    return () => {
      isActive = false;
    };
  }, [enabled, englishWidth, label, referenceLabel]);

  return { containerRef, measurementRef, referenceRef };
}
