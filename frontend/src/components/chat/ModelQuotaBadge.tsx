// frontend/src/components/chat/ModelQuotaBadge.tsx
//
// v0.13.0: compact visual indicator of the caller's remaining daily
// requests for a specific model.
//
// The badge is a small MUI Chip next to the model selector. Its color
// reflects the remaining ratio (green / amber / red). Clicking the
// badge opens a Popover listing every model with its own remaining
// count, so the user can compare at a glance without leaving the page.
//
// The component is purely presentational: it receives the current
// model's remaining count and limit, plus an optional list of all
// models with their counts. It does not fetch anything and does not
// own any state beyond the Popover anchor.
//
// v0.13.2: the `model` prop is now actually consumed by the aria-label
// in addition to the human-readable `label`. Before this it was
// declared in the props interface and documented as "used only for
// the aria-label", but it was never read anywhere in the body, which
// tripped TS6133 under the project's noUnusedLocals setting and broke
// `npm run build`. The fix is the minimal one: use the value where it
// was always intended to be used, instead of removing the prop or
// silencing the compiler.
//
// v0.17.4: the Popover opens diagonally down-right from the chip
// (anchorOrigin: bottom-right, transformOrigin: top-left), so it never
// covers its parent Chip. MUI auto-flips the popover if the chosen
// diagonal would overflow the viewport. This matches the diagonal
// positioning used by the model Selects and ExportMenu.

import { useState } from 'react';
import type { ReactNode } from 'react';
import { Box, Chip, Popover, Typography } from '@mui/material';
import type { ModelLimitRule } from '../../hooks/useQuotaStatus';
import { useLanguage } from '../../context/LanguageContext';

// Customize these values to adjust the quota badge text and border colors.
const QUOTA_BADGE_TEXT_COLOR = '#ffffff';
const QUOTA_BADGE_BORDER_COLOR = 'rgba(255, 255, 255, 0.3)';

export interface ModelQuotaEntry {
  model: string;
  label: string;
  remaining: number;
  limit: ModelLimitRule;
}

export interface ModelQuotaBadgeProps {
  // Model id this badge is rendered for. Surfaced in the aria-label
  // so screen readers announce the exact model id alongside the
  // human-readable label.
  model: string;
  // Human-readable model label shown in the Popover.
  label: string;
  // Current remaining count for this model, or null when the quota
  // state has not been loaded yet (the component then renders nothing).
  remaining: number | null;
  // Rule for this model, or null when the quota state is not loaded.
  limit: ModelLimitRule | null;
  // Optional full list of models with their remaining counts. When
  // provided, the Popover shows every entry; otherwise it falls back
  // to a single-line rendering for this model.
  allQuotas?: ModelQuotaEntry[];
}

function getColor(
  remaining: number,
  max: number,
): 'success' | 'warning' | 'error' {
  if (max <= 0) {
    return 'error';
  }
  const ratio = remaining / max;
  if (ratio >= 0.5) {
    return 'success';
  }
  if (ratio >= 0.2) {
    return 'warning';
  }
  return 'error';
}

export default function ModelQuotaBadge({
  model,
  label,
  remaining,
  limit,
  allQuotas,
}: ModelQuotaBadgeProps): ReactNode {
  const { t } = useLanguage();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);

  if (remaining === null || limit === null) {
    return null;
  }

  const open = Boolean(anchorEl);
  const color = getColor(remaining, limit.perIpMax);

  const handleOpen = (event: React.MouseEvent<HTMLElement>): void => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = (): void => {
    setAnchorEl(null);
  };

  return (
    <>
      <Chip
        size="small"
        variant="outlined"
        color={color}
        label={`${remaining} / ${limit.perIpMax}`}
        onClick={handleOpen}
        sx={{
          cursor: 'pointer',
          '& .MuiChip-label': {
            color: QUOTA_BADGE_TEXT_COLOR,
          },
          '&.MuiChip-outlined, &.MuiChip-outlined:hover': {
            borderColor: QUOTA_BADGE_BORDER_COLOR,
          },
        }}
        aria-label={t('quota.ariaLabel', { label, model, remaining, limit: limit.perIpMax })}
      />
      <Popover
        open={open}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
      >
        <Box sx={{ p: 2, minWidth: 280 }}>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>
            {t('quota.dailyTitle')}
          </Typography>
          {allQuotas && allQuotas.length > 0 ? (
            allQuotas.map((entry) => (
              <Box
                key={entry.model}
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 2,
                  py: 0.25,
                }}
              >
                <Typography variant="body2">{entry.label}</Typography>
                <Typography
                  variant="body2"
                  color={
                    entry.remaining <= 0 ? 'error.main' : 'text.secondary'
                  }
                >
                  {entry.remaining} / {entry.limit.perIpMax}
                </Typography>
              </Box>
            ))
          ) : (
            <Typography variant="body2" color="text.secondary">
              {label}: {remaining} / {limit.perIpMax}
            </Typography>
          )}
        </Box>
      </Popover>
    </>
  );
}