// frontend/src/components/chat/RangeFilterControl.tsx
//
// Reusable dual-range numeric filter control for the filter sidebar.
// Renders, top to bottom:
//   - a label
//   - a pair of numeric text fields (Min / Max) for precise entry
//   - a histogram (distribution of the underlying data values) split
//     into active and inactive segments per bin
//   - a MUI range Slider with two draggable thumbs
//
// The component is purely presentational: it owns only the transient
// drag state (so the slider feels responsive while the user drags)
// and defers the committed value to the parent through the
// onRangeChange callback. It never touches messages, storage or the
// API.
//
// Active / inactive marks:
//   - The histogram is built from a list of RangeMark entries supplied
//     by the parent (one entry per conversation turn that carries the
//     relevant metric).
//   - A mark is "active" when the owning turn is currently visible in
//     the chat (i.e. passes every active filter, including the current
//     range itself). Active marks are rendered in the accent color;
//     inactive marks are rendered in gray.
//   - Each histogram bin renders the active and inactive counts as a
//     stacked bar: the inactive portion sits at the bottom (gray), the
//     active portion on top (accent color). Dragging the slider min or
//     max immediately flips marks outside the new range to inactive
//     because the parent recomputes visibility on every onChange tick
//     (live-drag policy below).
//
// Atomic value contract (the fix for the "min does not apply / does
// not reset" bug):
//   - The parent callback receives BOTH edges in a single call:
//     onRangeChange(min, max). This is deliberate.
//   - The previous API exposed two independent callbacks
//     (onMinChange + onMaxChange) and the parent wired each of them
//     to a separate setState that spread the SAME stale filters
//     closure. When both edges were emitted in the same tick (which
//     happens on every drag tick under the live-update policy below),
//     the second setState overwrote the first and the min edge
//     silently reverted to null on the next render. The visible
//     symptom was a slider thumb that moved but a Min field that
//     stayed at 0 and a feed that did not filter.
//   - With a single atomic callback the parent performs exactly one
//     setState per user action, so the two edges can never race each
//     other.
//
// Null semantics:
//   - A null edge means "no filter at this edge" (i.e. the value sits
//     at its data-driven bound). Returning the thumb to the extreme
//     bound re-emits null so the filter badge does not light up for a
//     degenerate selection.
//
// Live-drag policy:
//   - Both the LOCAL state and the PARENT state are updated on every
//     onChange tick, not only on onChangeCommitted. The local state
//     keeps the Slider thumb pinned to the pointer for a smooth drag;
//     the parent state makes the numeric fields (which read the
//     parent value), the active-filter badge, the visible feed and the
//     active / inactive histogram split update while the user is still
//     dragging.
//   - onChangeCommitted still re-emits the final value as a safety
//     net: some browsers / input devices do not deliver a matching
//     final onChange for the last drag step, and the commit
//     guarantees the parent always ends up with the value the user
//     released at.
//   - Because the parent value now tracks the drag, a subsequent
//     Reset (parent -> null) produces a real value change and the
//     useEffect below syncs the local state back to boundMin /
//     boundMax. Without live updates, a drag that never moved the
//     parent value off null would leave the local thumb stuck after
//     Reset.
//
// The component is intentionally generic: label, bounds, marks and the
// value formatter are all props. Both the "total tokens per turn" and
// the "max latency per turn" controls use it.
//
// MUI v9 notes:
//   - System layout props go through sx.
//   - TextField uses slotProps.htmlInput / slotProps.input.
//   - Slider value is number[] for range mode; onChange and
//     onChangeCommitted both receive (event, value, activeThumb).

import { useEffect, useMemo, useState } from 'react';
import type { ChangeEvent, SyntheticEvent } from 'react';
import { Box, Slider, TextField, Typography } from '@mui/material';
import { useLanguage } from '../../context/LanguageContext';

// A single request mark on the histogram. One entry per conversation
// turn that carries the relevant numeric metric. The 'active' flag is
// supplied by the parent and reflects whether the owning turn is
// currently visible in the chat (i.e. passes every active filter,
// including the current range filter). Active marks are rendered in
// the accent color; inactive marks are rendered in gray.
export interface RangeMark {
  value: number;
  active: boolean;
}

interface RangeFilterControlProps {
  label: string;
  // Data-driven lower bound of the slider. Typically 0.
  boundMin: number;
  // Data-driven upper bound of the slider. Always > boundMin.
  boundMax: number;
  // Current filter value for the lower edge; null means "at boundMin".
  minValue: number | null;
  // Current filter value for the upper edge; null means "at boundMax".
  maxValue: number | null;
  // Atomic range update callback. Both edges are delivered together
  // so the parent performs a single setState per user action. Each
  // edge is either a number (active filter) or null (no filter at
  // that edge, i.e. the value sits at the corresponding bound).
  onRangeChange: (min: number | null, max: number | null) => void;
  // One entry per conversation turn that carries the relevant metric.
  // Drives both the histogram distribution and the active / inactive
  // split inside each bin.
  marks: RangeMark[];
  // Optional formatter for the slider's value label. Defaults to a
  // rounded integer string.
  formatValue?: (value: number) => string;
}

// Number of bins in the histogram. Tuned so the bars stay readable
// on the narrow sidebar without needing sub-pixel widths.
const HISTOGRAM_BINS = 20;

// Minimum bar height, in percent, for a bucket with at least one
// value. Keeps sparse data visible instead of collapsing to nothing.
const MIN_VISIBLE_BAR_PCT = 6;

// Per-bin counts split into active and inactive segments. The total
// (active + inactive) drives the bar height; the split drives the
// two-color stacked rendering.
interface HistogramBin {
  active: number;
  inactive: number;
}

// Converts a raw slider / field value on a given edge into the filter
// value expected by the parent. A value at (or beyond) the matching
// bound is reported as null so the edge is treated as "no filter".
function toFilterValue(
  value: number,
  boundMin: number,
  boundMax: number,
  edge: 'min' | 'max',
): number | null {
  const clamped = Math.min(boundMax, Math.max(boundMin, value));
  if (edge === 'min') {
    return clamped <= boundMin ? null : clamped;
  }
  return clamped >= boundMax ? null : clamped;
}

function RangeFilterControl({
  label,
  boundMin,
  boundMax,
  minValue,
  maxValue,
  onRangeChange,
  marks,
  formatValue,
}: RangeFilterControlProps) {
  const { t } = useLanguage();
  // Local slider position during drag. Initialized from the parent
  // value and re-synced whenever the parent value changes (for
  // example, when the user presses Reset in the sidebar footer). The
  // parent value now also changes on every drag tick (see
  // handleSliderChange below), so this effect stays in lockstep with
  // the drag as well.
  const [localMin, setLocalMin] = useState<number>(minValue ?? boundMin);
  const [localMax, setLocalMax] = useState<number>(maxValue ?? boundMax);

  useEffect(() => {
    setLocalMin(minValue ?? boundMin);
  }, [minValue, boundMin]);

  useEffect(() => {
    setLocalMax(maxValue ?? boundMax);
  }, [maxValue, boundMax]);

  // Bucket the marks into HISTOGRAM_BINS equally sized bins spanning
  // [boundMin, boundMax]. Values outside the range are clamped to the
  // extreme bins. Each bin accumulates its active and inactive counts
  // separately so the renderer can draw a stacked bar.
  const histogram = useMemo<HistogramBin[]>(() => {
    const bins: HistogramBin[] = Array.from(
      { length: HISTOGRAM_BINS },
      () => ({ active: 0, inactive: 0 }),
    );
    if (boundMax <= boundMin || marks.length === 0) {
      return bins;
    }
    const width = (boundMax - boundMin) / HISTOGRAM_BINS;
    for (const mark of marks) {
      const clamped = Math.min(boundMax, Math.max(boundMin, mark.value));
      const idx = Math.min(
        HISTOGRAM_BINS - 1,
        Math.floor((clamped - boundMin) / width),
      );
      if (mark.active) {
        bins[idx].active += 1;
      } else {
        bins[idx].inactive += 1;
      }
    }
    return bins;
  }, [marks, boundMin, boundMax]);

  const maxCount = useMemo(
    () =>
      Math.max(
        1,
        ...histogram.map((bin) => bin.active + bin.inactive),
      ),
    [histogram],
  );

  // Fires on every drag tick. Updates local state for the smooth
  // visual drag, and ALSO propagates BOTH edges to the parent in a
  // single atomic call so the numeric fields, the badge, the visible
  // feed and the active / inactive histogram split update live, and
  // so the min edge can never be clobbered by the max edge (see the
  // Atomic value contract note at the top).
  const handleSliderChange = (
    _event: Event,
    value: number | number[],
  ): void => {
    if (!Array.isArray(value)) {
      return;
    }
    const nextMin = value[0];
    const nextMax = value[1];

    setLocalMin(nextMin);
    setLocalMax(nextMax);

    onRangeChange(
      toFilterValue(nextMin, boundMin, boundMax, 'min'),
      toFilterValue(nextMax, boundMin, boundMax, 'max'),
    );
  };

  // Fires once on release. Kept as a safety net for input devices
  // that do not deliver a final onChange for the last drag step; the
  // value emitted here is always the same as the one already applied
  // by the last onChange above, so React treats it as a no-op.
  const handleSliderCommit = (
    _event: SyntheticEvent | Event,
    value: number | number[],
  ): void => {
    if (!Array.isArray(value)) {
      return;
    }
    onRangeChange(
      toFilterValue(value[0], boundMin, boundMax, 'min'),
      toFilterValue(value[1], boundMin, boundMax, 'max'),
    );
  };

  // The Min field edits only the lower edge; the upper edge is passed
  // through from the current prop value so the parent still receives
  // a complete pair.
  const handleMinFieldChange = (
    event: ChangeEvent<HTMLInputElement>,
  ): void => {
    const raw = event.target.value;
    if (raw === '') {
      // Empty field is treated as "no filter at this edge". The
      // slider snaps back to the lower bound and the input re-syncs
      // through the useEffect above.
      onRangeChange(null, maxValue);
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) {
      return;
    }
    onRangeChange(toFilterValue(parsed, boundMin, boundMax, 'min'), maxValue);
  };

  // The Max field edits only the upper edge; the lower edge is passed
  // through from the current prop value.
  const handleMaxFieldChange = (
    event: ChangeEvent<HTMLInputElement>,
  ): void => {
    const raw = event.target.value;
    if (raw === '') {
      onRangeChange(minValue, null);
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) {
      return;
    }
    onRangeChange(minValue, toFilterValue(parsed, boundMin, boundMax, 'max'));
  };

  const format = formatValue ?? ((v: number) => String(Math.round(v)));

  const displayMin = minValue ?? boundMin;
  const displayMax = maxValue ?? boundMax;

  return (
    <Box>
      <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
        {label}
      </Typography>

      <Box sx={{ display: 'flex', gap: 1, mb: 0.5 }}>
        <TextField
          size="small"
          type="number"
          label={t('filters.minimum')}
          value={displayMin}
          onChange={handleMinFieldChange}
          slotProps={{ htmlInput: { min: boundMin, max: boundMax } }}
          fullWidth
        />
        <TextField
          size="small"
          type="number"
          label={t('filters.maximum')}
          value={displayMax}
          onChange={handleMaxFieldChange}
          slotProps={{ htmlInput: { min: boundMin, max: boundMax } }}
          fullWidth
        />
      </Box>

      <Box sx={{ position: 'relative', pt: 0.5 }}>
        {/* Histogram: each bin is a stacked bar. The inactive portion
            (gray) sits at the bottom, the active portion (accent
            color) sits on top. The bar height reflects the total
            count in the bin; the split reflects the active /
            inactive ratio. Horizontal padding matches the slider
            thumb radius so the bars sit roughly under the draggable
            range. */}
        <Box
          sx={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 4,
            height: 40,
            display: 'flex',
            alignItems: 'flex-end',
            gap: '1px',
            px: '10px',
            pointerEvents: 'none',
          }}
        >
          {histogram.map((bin, i) => {
            const total = bin.active + bin.inactive;
            if (total === 0) {
              return <Box key={i} sx={{ flex: 1 }} />;
            }
            const heightPct = Math.max(
              MIN_VISIBLE_BAR_PCT,
              (total / maxCount) * 100,
            );
            return (
              <Box
                key={i}
                sx={{
                  flex: 1,
                  height: `${heightPct}%`,
                  display: 'flex',
                  flexDirection: 'column-reverse',
                  borderRadius: 0.5,
                  overflow: 'hidden',
                }}
              >
                <Box
                  sx={{
                    flex: bin.inactive,
                    bgcolor: 'text.disabled',
                    opacity: 0.4,
                  }}
                />
                <Box
                  sx={{
                    flex: bin.active,
                    bgcolor: 'warning.main',
                    opacity: 0.7,
                  }}
                />
              </Box>
            );
          })}
        </Box>

        {/* Slider on top of the histogram. `position: relative` and a
            small z-index keep the thumbs clickable above the bars. */}
        <Box sx={{ position: 'relative', zIndex: 1 }}>
          <Slider
            size="small"
            value={[localMin, localMax]}
            min={boundMin}
            max={boundMax}
            onChange={handleSliderChange}
            onChangeCommitted={handleSliderCommit}
            valueLabelDisplay="auto"
            valueLabelFormat={format}
            getAriaLabel={(index) =>
              index === 0 ? `${label} ${t('filters.minimum').toLowerCase()}` : `${label} ${t('filters.maximum').toLowerCase()}`
            }
          />
        </Box>
      </Box>
    </Box>
  );
}

export default RangeFilterControl;