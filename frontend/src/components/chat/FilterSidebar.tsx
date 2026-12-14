// frontend/src/components/chat/FilterSidebar.tsx
//
// Left-hand filter panel for the chat feed. On desktop, the panel is an
// inline flex sidebar and preserves the existing layout-shift animation.
// On smaller screens, it becomes a fixed overlay with a dimmed backdrop,
// so opening filters never changes the chat feed width or position.
//
// The panel owns no application state and does not touch messages,
// sessionStorage or the API conversation. Filters are applied by
// ChatPage to the rendered rows; hiding a turn hides both the user
// request and every assistant reply that belongs to it.
//
// The panel is closed automatically when a new stream starts so that
// an in-flight response is never hidden by a stale filter.
//
// Responsive display contract:
//   - At 1300px and wider, the OUTER Box owns the animated width and
//     continues to shift the surrounding flex layout as before.
//   - Below 1300px, the OUTER Box is fixed to the viewport and does not
//     participate in document flow. A separate backdrop dims the page.
//   - The INNER Box keeps a fixed width and becomes the overlay surface
//     on smaller screens. Its content and all filter controls are shared
//     across both layouts; only positioning changes at the breakpoint.
//   - visibility follows `open` without a transition so closed controls
//     stay out of keyboard navigation and the accessibility tree.
//
// Controls:
//   - Feedback radio group (any / liked / disliked / unrated)
//   - Kind radio group (any / plan / answer)
//   - Mode radio group (any / single / compare)
//   - Integrity radio group (any / complete / orphaned) with help tooltips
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

import { useEffect, useMemo } from 'react';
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
  Tooltip,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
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
import { glassBackdropSx } from '../../styles/glass';
import { useLanguage } from '../../context/LanguageContext';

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

// The sidebar is reduced to 255px and still shrinks on very narrow
// viewports to avoid forcing horizontal page overflow.
const SIDEBAR_WIDTH = 255;
const SIDEBAR_WIDTH_SX = {
  xs: `min(85vw, ${SIDEBAR_WIDTH}px)`,
  sm: `${SIDEBAR_WIDTH}px`,
} as const;

// Center section headings without changing option-label alignment.
const FILTER_SECTION_TITLE_SX = {
  mb: 0.5,
  width: '100%',
  textAlign: 'center',
} as const;

// Allow option labels to wrap while keeping each control aligned.
const FILTER_OPTION_SX = {
  m: 0,
  width: '100%',
  minWidth: 0,
  alignItems: 'center',
  '& .MuiFormControlLabel-label': {
    display: 'block',
    flex: 1,
    minWidth: 0,
    whiteSpace: 'normal',
    overflowWrap: 'anywhere',
    textAlign: 'left',
  },
} as const;

// Keep both numeric range controls inside the sidebar's available width.
const RANGE_CONTROL_SX = {
  width: '100%',
  '& .MuiTypography-root:first-of-type': {
    width: '100%',
    textAlign: 'center',
  },
  minWidth: 0,
  maxWidth: '100%',
  '& .MuiTextField-root': {
    flex: '1 1 0%',
    minWidth: 0,
    maxWidth: '100%',
  },
  '& .MuiInputBase-root': { width: '100%', minWidth: 0 },
  '& .MuiSlider-root': {
    width: '100%',
    minWidth: 0,
    maxWidth: '100%',
    boxSizing: 'border-box',
  },
} as const;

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
  const { t } = useLanguage();

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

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
        // Small screens: use a fixed viewport layer that never
        // participates in the chat feed's flex layout.
        // Desktop: restore the original animated inline sidebar.
        width: '100vw',
        position: 'fixed',
        inset: 0,
        // Keep the navigation bar above the mobile filter overlay.
        zIndex: (theme) => theme.zIndex.appBar - 1,
        flexShrink: 0,
        boxSizing: 'border-box',
        height: '100dvh',
        overflow: 'visible',
        '@media (min-width: 1300px)': {
          width: open ? `${SIDEBAR_WIDTH}px` : 0,
          position: 'relative',
          inset: 'auto',
          zIndex: 'auto',
          height: '100%',
          overflow: 'hidden',
        },
        pointerEvents: open ? 'auto' : 'none',
        // Keep the closed panel out of keyboard navigation and the
        // accessibility tree without animating visibility.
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
        component="button"
        type="button"
        onClick={onClose}
        aria-label={t('filters.close')}
        sx={{
          display: 'block',
          '@media (min-width: 1300px)': {
            display: 'none',
          },
          position: 'absolute',
          inset: 0,
          zIndex: 0,
          width: '100%',
          height: '100%',
          m: 0,
          p: 0,
          border: 0,
          appearance: 'none',
          cursor: 'default',
          bgcolor: 'rgba(0, 0, 0, 0.58)',
          opacity: open ? 1 : 0,
          visibility: open ? 'visible' : 'hidden',
          transition: (theme) =>
            theme.transitions.create(['opacity', 'visibility'], {
              duration: theme.transitions.duration.shorter,
            }),
        }}
      />
      <Box
        sx={{
          // The same fixed-width panel is used in both layouts. It is
          // positioned over the backdrop on small screens and remains
          // in normal flex flow on desktop.
          position: 'absolute',
          top: 'var(--global-nav-bar-height, 38px)',
          left: 0,
          zIndex: 1,
          width: SIDEBAR_WIDTH_SX,
          maxWidth: '100%',
          minWidth: 0,
          height: 'calc(100dvh - var(--global-nav-bar-height, 38px))',
          boxSizing: 'border-box',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          borderRight: 1,
          borderColor: 'divider',
          bgcolor: 'background.paper',
          backgroundImage:
            'linear-gradient(135deg, rgba(255, 255, 255, 0.07) 0%, rgba(255, 255, 255, 0.02) 100%)',
          ...glassBackdropSx,
          boxShadow:
            '0 12px 40px rgba(0, 0, 0, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
          '@media (min-width: 1300px)': {
            position: 'relative',
            top: 'auto',
            left: 'auto',
            height: '100%',
            boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08)',
          },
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
          <Typography variant="h6">{t('filters.title')}</Typography>
          <IconButton
            size="small"
            onClick={onClose}
            aria-label={t('filters.close')}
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
            width: '100%',
            minWidth: 0,
            boxSizing: 'border-box',
            // Inherit the shared scrollbar styles from styles/scrollbar.ts.
            // Horizontal scrolling is intentionally disabled.
            overflowY: 'auto',
            overflowX: 'hidden',
            textAlign: 'left',
            flex: 1,
            minHeight: 0,
          }}
        >
          <Box>
            <Typography variant="subtitle2" sx={FILTER_SECTION_TITLE_SX}>
              {t('filters.feedback')}
            </Typography>
            <RadioGroup
              sx={{ width: '100%', minWidth: 0 }}
              value={filters.feedback}
              onChange={(event) =>
                handleFeedbackChange(event.target.value as FeedbackFilter)
              }
            >
              <FormControlLabel
                sx={FILTER_OPTION_SX}
                value="any"
                control={<Radio size="small" />}
                label={t('filters.any')}
              />
              <FormControlLabel
                sx={FILTER_OPTION_SX}
                value="liked"
                control={<Radio size="small" />}
                label={t('filters.liked')}
              />
              <FormControlLabel
                sx={FILTER_OPTION_SX}
                value="disliked"
                control={<Radio size="small" />}
                label={t('filters.disliked')}
              />
              <FormControlLabel
                sx={FILTER_OPTION_SX}
                value="unrated"
                control={<Radio size="small" />}
                label={t('filters.unrated')}
              />
            </RadioGroup>
          </Box>

          <Divider />

          <Box>
            <Typography variant="subtitle2" sx={FILTER_SECTION_TITLE_SX}>
              {t('filters.kind')}
            </Typography>
            <RadioGroup
              sx={{ width: '100%', minWidth: 0 }}
              value={filters.kind}
              onChange={(event) =>
                handleKindChange(event.target.value as KindFilter)
              }
            >
              <FormControlLabel
                sx={FILTER_OPTION_SX}
                value="any"
                control={<Radio size="small" />}
                label={t('filters.any')}
              />
              <FormControlLabel
                sx={FILTER_OPTION_SX}
                value="plan"
                control={<Radio size="small" />}
                label={t('filters.plan')}
              />
              <FormControlLabel
                sx={FILTER_OPTION_SX}
                value="answer"
                control={<Radio size="small" />}
                label={t('filters.answer')}
              />
            </RadioGroup>
          </Box>

          <Divider />

          <Box>
            <Typography variant="subtitle2" sx={FILTER_SECTION_TITLE_SX}>
              {t('filters.mode')}
            </Typography>
            <RadioGroup
              sx={{ width: '100%', minWidth: 0 }}
              value={filters.mode}
              onChange={(event) =>
                handleModeChange(event.target.value as ModeFilter)
              }
            >
              <FormControlLabel
                sx={FILTER_OPTION_SX}
                value="any"
                control={<Radio size="small" />}
                label={t('filters.any')}
              />
              <FormControlLabel
                sx={FILTER_OPTION_SX}
                value="single"
                control={<Radio size="small" />}
                label={t('filters.singleModel')}
              />
              <FormControlLabel
                sx={FILTER_OPTION_SX}
                value="compare"
                control={<Radio size="small" />}
                label={t('filters.comparePair')}
              />
            </RadioGroup>
          </Box>

          <Divider />

          <Box>
            <Typography variant="subtitle2" sx={FILTER_SECTION_TITLE_SX}>
              {t('filters.integrity')}
            </Typography>
            <RadioGroup
              sx={{ width: '100%', minWidth: 0 }}
              value={filters.integrity}
              onChange={(event) =>
                handleIntegrityChange(event.target.value as IntegrityFilter)
              }
            >
              <FormControlLabel
                sx={FILTER_OPTION_SX}
                value="any"
                control={<Radio size="small" />}
                label={t('filters.all')}
              />
              <FormControlLabel
                sx={FILTER_OPTION_SX}
                value="complete"
                control={<Radio size="small" />}
                label={
                  <Box
                    component="span"
                    sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}
                  >
                    {t('filters.complete')}
                    <Tooltip
                      title={t('filters.completeDescription')}
                      placement="right"
                      arrow
                    >
                      <Box
                        component="span"
                        role="img"
                        aria-label={t('filters.aboutComplete')}
                        sx={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          color: 'info.main',
                          cursor: 'help',
                        }}
                      >
                        <InfoOutlinedIcon sx={{ fontSize: 16 }} />
                      </Box>
                    </Tooltip>
                  </Box>
                }
              />
              <FormControlLabel
                sx={FILTER_OPTION_SX}
                value="orphaned"
                control={<Radio size="small" />}
                label={
                  <Box
                    component="span"
                    sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}
                  >
                    {t('filters.orphaned')}
                    <Tooltip
                      title={t('filters.orphanedDescription')}
                      placement="right"
                      arrow
                    >
                      <Box
                        component="span"
                        role="img"
                        aria-label={t('filters.aboutOrphaned')}
                        sx={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          color: 'info.main',
                          cursor: 'help',
                        }}
                      >
                        <InfoOutlinedIcon sx={{ fontSize: 16 }} />
                      </Box>
                    </Tooltip>
                  </Box>
                }
              />
            </RadioGroup>
          </Box>

          <Divider />

          <Box>
            <Typography variant="subtitle2" sx={FILTER_SECTION_TITLE_SX}>
              {t('filters.models')}
            </Typography>
            {availableModels.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                {t('filters.noModels')}
              </Typography>
            ) : (
              <FormGroup sx={{ width: '100%', minWidth: 0 }}>
                {availableModels.map((modelId) => (
                  <FormControlLabel
                    sx={FILTER_OPTION_SX}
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

          <Box sx={RANGE_CONTROL_SX}>
            <RangeFilterControl
              label={t('filters.totalTokensPerTurn')}
              boundMin={0}
              boundMax={tokenBoundMax}
              minValue={filters.minTokens}
              maxValue={filters.maxTokens}
              onRangeChange={handleTokensRangeChange}
              marks={tokenMarks}
            />
          </Box>

          <Divider />

          <Box sx={RANGE_CONTROL_SX}>
            <RangeFilterControl
              label={t('filters.maxLatencyPerTurn')}
              boundMin={0}
              boundMax={latencyBoundMax}
              minValue={filters.minLatency}
              maxValue={filters.maxLatency}
              onRangeChange={handleLatencyRangeChange}
              marks={latencyMarks}
            />
          </Box>
        </Box>

        <Divider />
        <Box
          sx={{
            p: 2,
            display: 'flex',
            gap: 1,
            justifyContent: 'space-between',
            alignItems: 'center',
            minWidth: 0,
            boxSizing: 'border-box',
          }}
        >
          <Typography variant="caption" color="text.secondary">
            {resultCount} / {totalCount} {t('filters.turns')}
          </Typography>
          <Button
            size="small"
            variant="outlined"
            startIcon={<RestartAltIcon />}
            onClick={handleReset}
          >
            {t('filters.reset')}
          </Button>
        </Box>
      </Box>
    </Box>
  );
}

export default FilterSidebar;