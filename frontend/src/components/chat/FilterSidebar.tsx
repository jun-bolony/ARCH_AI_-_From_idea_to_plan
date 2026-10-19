// frontend/src/components/chat/FilterSidebar.tsx
//
// Left-hand filter panel for the chat feed. The panel is an INLINE
// flex sidebar: it participates in the same visual layer as the chat
// (no overlay, no backdrop, no portal) and pushes the feed to the
// right by its own width while open. The chat remains fully
// interactive while the panel is open, so the user can keep reading,
// copying, streaming or interacting with any control without being
// forced to close the filters first.
//
// The panel owns no application state and does not touch messages,
// sessionStorage or the API conversation. Filters are applied by
// ChatPage to the rendered rows; hiding a turn hides both the user
// request and every assistant reply that belongs to it.
//
// The panel is closed automatically when a new stream starts so that
// an in-flight response is never hidden by a stale filter.
//
// Animation contract:
//   - The OUTER Box owns the animated width (open ? panelWidth : 0).
//     Animating the outer width shifts the surrounding flex layout
//     smoothly and reversibly.
//   - The INNER Box owns a FIXED width so the panel content does not
//     reflow while the outer width animates; the outer Box clips any
//     overflow.
//   - Both boxes share the same breakpoint map so the closed -> open
//     transition lands exactly on the visible panel width.
//   - visibility follows `open` without a transition: while collapsed
//     the panel is removed from the tab order and from assistive
//     technologies, which keeps keyboard navigation clean.
//
// Controls:
//   - Feedback radio group (any / liked / disliked / unrated)
//   - Kind radio group (any / plan / answer)
//   - Mode radio group (any / single / compare)
//   - Integrity radio group (any / complete / orphaned)
//   - Model checkbox list (only models actually present in the
//     session are offered)
//   - Total tokens per turn: dual-range slider with a histogram and
//     precise Min / Max text fields
//   - Max latency per turn (ms): dual-range slider with a histogram
//     and precise Min / Max text fields
//   - Footer with a "X / Y turns" counter and a Reset button
//
// Active / inactive slider marks:
//   - The two range sliders now receive per-turn mark lists instead of
//     flat value arrays. Each mark carries the turn's numeric value and
//     an 'active' flag supplied by ChatPage (true when the owning turn
//     is currently visible in the chat).
//   - The slider histogram renders active marks in the accent color and
//     inactive marks in gray, splitting each bin into stacked segments.
//   - Dragging the min / max thumbs updates the range filter live, so
//     marks outside the new range flip to inactive immediately.
//
// The two range sliders use RangeFilterControl, which is a purely
// presentational component. The parent-side handlers below MUST
// forward both edges of the range in a SINGLE onChange call:
// RangeFilterControl already delivers them atomically through
// onRangeChange, and the whole point of that contract is that the
// FilterSidebar never issues two setState calls that could race each
// other through a stale filters closure.
//
// Bounds for each slider are derived from the mark values supplied by
// ChatPage (one entry per visible conversation turn that carries the
// relevant metric), with a floor of 1000 so an empty or tiny session
// still yields a usable slider.

import { useMemo } from 'react';
import {
  Box,
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  FormGroup,
  IconButton,
  Radio,
  RadioGroup,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import RangeFilterControl from './RangeFilterControl';
import type { RangeMark } from './RangeFilterControl';
import type {
  ChatFilters,
  FeedbackFilter,
  IntegrityFilter,
  KindFilter,
  ModeFilter,
} from '../../utils/chatFilters';
import { DEFAULT_FILTERS } from '../../utils/chatFilters';
import { getModelLabel } from '../../pages/chatPageHelpers';

interface FilterSidebarProps {
  open: boolean;
  onClose: () => void;
  filters: ChatFilters;
  onChange: (filters: ChatFilters) => void;
  // Model ids that actually appear in the current session. Only these
  // are offered as filter options.
  availableModels: string[];
  // How many conversation turns match the current filter set.
  resultCount: number;
  // Total number of conversation turns in the session.
  totalCount: number;
  // Per-turn mark lists for the two range sliders. Each entry carries
  // the turn's numeric value and whether the owning turn is currently
  // visible in the chat (active) or filtered out (inactive). Drives
  // both the bounds and the histogram of the corresponding slider.
  tokenMarks: RangeMark[];
  latencyMarks: RangeMark[];
}

// Lower bound used when computing the slider upper bound. Guarantees
// a usable slider even for an empty or tiny session.
const SLIDER_BOUND_FLOOR = 1000;

function FilterSidebar({
  open,
  onClose,
  filters,
  onChange,
  availableModels,
  resultCount,
  totalCount,
  tokenMarks,
  latencyMarks,
}: FilterSidebarProps) {
  const handleFeedbackChange = (value: FeedbackFilter): void => {
    onChange({ ...filters, feedback: value });
  };

  const handleKindChange = (value: KindFilter): void => {
    onChange({ ...filters, kind: value });
  };

  const handleModeChange = (value: ModeFilter): void => {
    onChange({ ...filters, mode: value });
  };

  const handleIntegrityChange = (value: IntegrityFilter): void => {
    onChange({ ...filters, integrity: value });
  };

  const handleModelToggle = (modelId: string): void => {
    const nextModels = filters.models.includes(modelId)
      ? filters.models.filter((id) => id !== modelId)
      : [...filters.models, modelId];
    onChange({ ...filters, models: nextModels });
  };

  // Single atomic handler per range slider. Forwarding both edges in
  // ONE onChange call is what guarantees the min edge can never be
  // clobbered by the max edge inside a stale filters closure.
  const handleTokensRangeChange = (
    min: number | null,
    max: number | null,
  ): void => {
    onChange({ ...filters, minTokens: min, maxTokens: max });
  };

  const handleLatencyRangeChange = (
    min: number | null,
    max: number | null,
  ): void => {
    onChange({ ...filters, minLatency: min, maxLatency: max });
  };

  const handleReset = (): void => {
    onChange({ ...DEFAULT_FILTERS });
  };

  // Slider upper bounds derived from the real mark values with a hard
  // floor, so an empty session still shows a usable slider instead of
  // a degenerate zero-width one.
  const tokenBoundMax = useMemo(
    () =>
      Math.max(
        SLIDER_BOUND_FLOOR,
        ...tokenMarks.map((mark) => mark.value),
      ),
    [tokenMarks],
  );
  const latencyBoundMax = useMemo(
    () =>
      Math.max(
        SLIDER_BOUND_FLOOR,
        ...latencyMarks.map((mark) => mark.value),
      ),
    [latencyMarks],
  );

  return (
    <Box
      sx={{
        // Animated shell: the width drives the layout shift of the
        // sibling feed. overflow: hidden clips the inner content so
        // the panel appears to slide in from the left edge.
        width: open ? { xs: '85vw', sm: 340 } : 0,
        flexShrink: 0,
        height: '100%',
        overflow: 'hidden',
        // Keep the collapsed panel out of the tab order and away from
        // screen readers. This is intentionally NOT transitioned: the
        // width animation alone handles the visual slide.
        visibility: open ? 'visible' : 'hidden',
        transition: (theme) =>
          theme.transitions.create('width', {
            duration: theme.transitions.duration.shorter,
            easing: theme.transitions.easing.easeOut,
          }),
      }}
      aria-hidden={!open}
    >
      <Box
        sx={{
          // Fixed-width inner panel. Must mirror the outer open width
          // so the closed -> open transition lands exactly on the
          // visible panel. The flex column layout is what Drawer used
          // to provide.
          width: { xs: '85vw', sm: 340 },
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          borderRight: 1,
          borderColor: 'divider',
          bgcolor: 'background.paper',
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            p: 2,
          }}
        >
          <Typography variant="h6">Filters</Typography>
          <IconButton
            size="small"
            onClick={onClose}
            aria-label="Close filters"
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>
        <Divider />

        <Box
          sx={{
            p: 2,
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
            overflowY: 'auto',
            flex: 1,
            minHeight: 0,
          }}
        >
          <Box>
            <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
              Feedback
            </Typography>
            <RadioGroup
              value={filters.feedback}
              onChange={(event) =>
                handleFeedbackChange(event.target.value as FeedbackFilter)
              }
            >
              <FormControlLabel
                value="any"
                control={<Radio size="small" />}
                label="Any"
              />
              <FormControlLabel
                value="liked"
                control={<Radio size="small" />}
                label="Liked"
              />
              <FormControlLabel
                value="disliked"
                control={<Radio size="small" />}
                label="Disliked"
              />
              <FormControlLabel
                value="unrated"
                control={<Radio size="small" />}
                label="Unrated"
              />
            </RadioGroup>
          </Box>

          <Divider />

          <Box>
            <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
              Kind
            </Typography>
            <RadioGroup
              value={filters.kind}
              onChange={(event) =>
                handleKindChange(event.target.value as KindFilter)
              }
            >
              <FormControlLabel
                value="any"
                control={<Radio size="small" />}
                label="Any"
              />
              <FormControlLabel
                value="plan"
                control={<Radio size="small" />}
                label="Plan"
              />
              <FormControlLabel
                value="answer"
                control={<Radio size="small" />}
                label="Answer"
              />
            </RadioGroup>
          </Box>

          <Divider />

          <Box>
            <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
              Mode
            </Typography>
            <RadioGroup
              value={filters.mode}
              onChange={(event) =>
                handleModeChange(event.target.value as ModeFilter)
              }
            >
              <FormControlLabel
                value="any"
                control={<Radio size="small" />}
                label="Any"
              />
              <FormControlLabel
                value="single"
                control={<Radio size="small" />}
                label="Single model"
              />
              <FormControlLabel
                value="compare"
                control={<Radio size="small" />}
                label="Compare pair"
              />
            </RadioGroup>
          </Box>

          <Divider />

          <Box>
            <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
              Integrity
            </Typography>
            <RadioGroup
              value={filters.integrity}
              onChange={(event) =>
                handleIntegrityChange(event.target.value as IntegrityFilter)
              }
            >
              <FormControlLabel
                value="any"
                control={<Radio size="small" />}
                label="All"
              />
              <FormControlLabel
                value="complete"
                control={<Radio size="small" />}
                label="Complete (question + answer)"
              />
              <FormControlLabel
                value="orphaned"
                control={<Radio size="small" />}
                label="Orphaned (missing pair)"
              />
            </RadioGroup>
          </Box>

          <Divider />

          <Box>
            <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
              Models
            </Typography>
            {availableModels.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No models in this session yet.
              </Typography>
            ) : (
              <FormGroup>
                {availableModels.map((modelId) => (
                  <FormControlLabel
                    key={modelId}
                    control={
                      <Checkbox
                        size="small"
                        checked={filters.models.includes(modelId)}
                        onChange={() => handleModelToggle(modelId)}
                      />
                    }
                    label={getModelLabel(modelId)}
                  />
                ))}
              </FormGroup>
            )}
          </Box>

          <Divider />

          <RangeFilterControl
            label="Total tokens per turn"
            boundMin={0}
            boundMax={tokenBoundMax}
            minValue={filters.minTokens}
            maxValue={filters.maxTokens}
            onRangeChange={handleTokensRangeChange}
            marks={tokenMarks}
          />

          <Divider />

          <RangeFilterControl
            label="Max latency per turn (ms)"
            boundMin={0}
            boundMax={latencyBoundMax}
            minValue={filters.minLatency}
            maxValue={filters.maxLatency}
            onRangeChange={handleLatencyRangeChange}
            marks={latencyMarks}
          />
        </Box>

        <Divider />
        <Box
          sx={{
            p: 2,
            display: 'flex',
            gap: 1,
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <Typography variant="caption" color="text.secondary">
            {resultCount} / {totalCount} turns
          </Typography>
          <Button
            size="small"
            variant="outlined"
            startIcon={<RestartAltIcon />}
            onClick={handleReset}
          >
            Reset
          </Button>
        </Box>
      </Box>
    </Box>
  );
}

export default FilterSidebar;