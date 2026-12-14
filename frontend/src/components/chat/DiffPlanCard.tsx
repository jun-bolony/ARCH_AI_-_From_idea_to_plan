// frontend/src/components/chat/DiffPlanCard.tsx
//
// Diff-aware rendering of a structured plan, used inside a compare pair
// when the user enables diff mode on that pair. Renders the same
// sections as IdeaCard (Summary, Tech Stack, dynamic sections, Risks)
// but applies a colour-coded background to every item whose status is
// "unique" (present only on this side) or "different" (same key, but
// content differs from the other side).
//
// Expansion mirrors IdeaCard: a CSS grid whose "grid-template-rows"
// animates between "0fr" and "1fr". MUI <Collapse> is intentionally not
// used, because it breaks inside an overflow:auto parent by locking
// onto an intermediate scrollHeight while the feed is scrollable.
//
// This component never writes to storage and never issues a backend
// call. It is a pure function of its props (plan, highlights, expanded)
// and the toggle callback.
//
// Hover legend: instead of a static caption at the bottom, every
// highlighted leaf item (bullet, stack option, table cell, list item,
// risk) is wrapped in a MUI Tooltip that explains the colour on hover,
// and the item itself gets a stronger background tint while the cursor
// is over it. Stack areas (containers of options) are intentionally
// NOT wrapped in a tooltip and do NOT receive a hover tint: hovering an
// inner option must highlight the option only, not the entire area.
// This keeps "hover highlights the specific item" true for every
// level of nesting.
//
// AI-generated plan title (post-Stage 15): the card header now renders
// the plan's own `plan.title` (AI-generated, in the user's language)
// followed by a compact "(diff view)" suffix. Previously the header
// was the hard-coded string "Development Plan (diff view)". The
// suffix is kept so the user can still recognize that the two cards
// belong to a diff-enabled compare pair.
//
// Sticky header (when expanded): the header (CardActionArea) is wrapped
// in a Box that becomes sticky below the global navigation bar while the
// card is expanded. Its blur radius uses the shared card-header setting.
// The sticky constraint is bounded by the Card itself,
// so the header never extends below the card's bottom edge. MUI `Card`
// applies `overflow: hidden` by default, which would turn the Card
// into a scroll container and break sticky; we override it to
// `overflow: 'clip'` so sticky keeps tracking the outer feed.

import {
  Box,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import type { ReactElement, ReactNode } from 'react';
import type { ProjectPlan } from '../../types/chat';
import type {
  DiffItemStatus,
  HighlightedSection,
  PlanHighlights,
} from '../../utils/diffHighlights';
import { glassBackdropSx } from '../../styles/glass';
import { useLanguage } from '../../context/LanguageContext';
import type { TranslateFunction } from '../../context/LanguageContext';
import {
  localizeLegacySectionColumn,
  localizeLegacySectionTitle,
} from '../../utils/planLocalization';

interface DiffPlanCardProps {
  plan: ProjectPlan;
  highlights: PlanHighlights;
  expanded: boolean;
  onToggle: () => void;
}

// Base tint for a stack area. No hover: the area is a container of
// options and must not be highlighted when the cursor is on a child.
function areaStatusSx(status: DiffItemStatus) {
  if (status === 'unique') {
    return {
      bgcolor: 'rgba(255, 152, 0, 0.12)',
      borderLeft: '3px solid',
      borderLeftColor: 'warning.main',
      borderRadius: 0.5,
      pl: 1,
      py: 0.25,
    };
  }
  if (status === 'different') {
    return {
      bgcolor: 'rgba(33, 150, 243, 0.12)',
      borderLeft: '3px solid',
      borderLeftColor: 'info.main',
      borderRadius: 0.5,
      pl: 1,
      py: 0.25,
    };
  }
  return { pl: 1, py: 0.25 };
}

// Base tint + hover highlight for leaf-level items (bullets, stack
// options, list items, risks).
function itemStatusSx(status: DiffItemStatus) {
  if (status === 'unique') {
    return {
      bgcolor: 'rgba(255, 152, 0, 0.12)',
      borderLeft: '3px solid',
      borderLeftColor: 'warning.main',
      borderRadius: 0.5,
      pl: 1,
      py: 0.25,
      transition: 'background-color 0.15s ease',
      '&:hover': {
        bgcolor: 'rgba(255, 152, 0, 0.3)',
      },
    };
  }
  if (status === 'different') {
    return {
      bgcolor: 'rgba(33, 150, 243, 0.12)',
      borderLeft: '3px solid',
      borderLeftColor: 'info.main',
      borderRadius: 0.5,
      pl: 1,
      py: 0.25,
      transition: 'background-color 0.15s ease',
      '&:hover': {
        bgcolor: 'rgba(33, 150, 243, 0.3)',
      },
    };
  }
  return { pl: 1, py: 0.25 };
}

// Background for a table cell. Uses an inset box-shadow instead of a
// border so the cell padding is not affected. Hover strengthens the
// tint the same way as itemStatusSx does for block items.
function cellStatusSx(status: DiffItemStatus) {
  if (status === 'unique') {
    return {
      bgcolor: 'rgba(255, 152, 0, 0.12)',
      boxShadow: 'inset 3px 0 0 0 #ff9800',
      transition: 'background-color 0.15s ease',
      '&:hover': {
        bgcolor: 'rgba(255, 152, 0, 0.3)',
      },
    };
  }
  if (status === 'different') {
    return {
      bgcolor: 'rgba(33, 150, 243, 0.12)',
      boxShadow: 'inset 3px 0 0 0 #2196f3',
      transition: 'background-color 0.15s ease',
      '&:hover': {
        bgcolor: 'rgba(33, 150, 243, 0.3)',
      },
    };
  }
  return {};
}

function tooltipTitle(status: DiffItemStatus, t: TranslateFunction): string | null {
  if (status === 'unique') {
    return t('plan.uniqueToSide');
  }
  if (status === 'different') {
    return t('plan.sameKeyDifferentContent');
  }
  return null;
}

// Wraps a leaf highlighted item in a tooltip when it is "unique" or
// "different". "Shared" items are rendered without a wrapper (no tint,
// no tooltip). The child must be a single ReactElement so the MUI
// Tooltip can attach its ref.
function DiffTooltip({
  status,
  children,
}: {
  status: DiffItemStatus;
  children: ReactElement;
}): ReactNode {
  const { t } = useLanguage();
  const title = tooltipTitle(status, t);
  if (!title) {
    return children;
  }
  return (
    <Tooltip title={title} arrow placement="top">
      {children}
    </Tooltip>
  );
}

function SectionTitle({ children }: { children: ReactNode }): ReactNode {
  return (
    <Typography
      variant="subtitle2"
      sx={{ fontWeight: 600, mt: 1.5, mb: 0.5 }}
    >
      {children}
    </Typography>
  );
}

function renderSection(
  section: HighlightedSection,
  index: number,
  t: TranslateFunction,
): ReactNode {
  const key = `${section.title}-${index}`;

  if (section.type === 'table') {
    return (
      <Box key={key} sx={{ mb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
            {localizeLegacySectionTitle(section.title, t)}
          </Typography>
          {section.status === 'unique' ? (
            <Chip
              size="small"
              label={t('plan.unique')}
              color="warning"
              variant="outlined"
            />
          ) : null}
        </Box>
        <TableContainer sx={{ mt: 0.5 }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                {section.columns.map((column, columnIndex) => (
                  <TableCell
                    key={`${column}-${columnIndex}`}
                    sx={{ fontWeight: 600 }}
                  >
                    {localizeLegacySectionColumn(section.title, column, t)}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {section.rows.map((row, rowIndex) => (
                <TableRow key={`row-${rowIndex}`}>
                  {row.map((cell, cellIndex) => (
                    <TableCell
                      key={`cell-${rowIndex}-${cellIndex}`}
                      sx={cellStatusSx(cell.status)}
                    >
                      {cell.status === 'shared' ? (
                        cell.text
                      ) : (
                        <Tooltip
                          title={
                            cell.status === 'unique'
                              ? t('plan.uniqueToSide')
                              : t('plan.sameKeyDifferentContent')
                          }
                          arrow
                          placement="top"
                        >
                          <Box
                            component="span"
                            sx={{ display: 'block' }}
                          >
                            {cell.text}
                          </Box>
                        </Tooltip>
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>
    );
  }

  return (
    <Box key={key} sx={{ mb: 1 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
          {localizeLegacySectionTitle(section.title, t)}
        </Typography>
        {section.status === 'unique' ? (
          <Chip
            size="small"
            label={t('plan.unique')}
            color="warning"
            variant="outlined"
          />
        ) : null}
      </Box>
      <Stack direction="column" spacing={0.25} sx={{ mt: 0.5 }}>
        {section.items.map((item, itemIndex) => (
          <DiffTooltip key={`item-${itemIndex}`} status={item.status}>
            <Box sx={itemStatusSx(item.status)}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {item.title}
              </Typography>
              {item.description ? (
                <Typography variant="body2" color="text.secondary">
                  {item.description}
                </Typography>
              ) : null}
            </Box>
          </DiffTooltip>
        ))}
      </Stack>
    </Box>
  );
}

export default function DiffPlanCard({
  plan,
  highlights,
  expanded,
  onToggle,
}: DiffPlanCardProps): ReactNode {
  const { t } = useLanguage();
  return (
    <Card
      variant="outlined"
      sx={{
        bgcolor: 'background.paper',
        // Override MUI's default `overflow: hidden` (which would turn
        // this Card into a scroll container and break sticky). See the
        // header comment for details.
        overflow: 'clip',
      }}
    >
      {/*
        Sticky header. While the card is expanded, this bar sticks to
        the top of the feed's scrollport. The sticky constraint is
        bounded by the Card, so the header never extends below the
        card's bottom edge.
      */}
      <Box
        sx={{
          position: expanded ? 'sticky' : 'static',
          top: 'var(--global-nav-bar-height, 38px)',
          zIndex: 1,
          bgcolor: 'background.paper',
          backgroundImage:
            'linear-gradient(105deg, rgba(255, 255, 255, 0.07), rgba(255, 255, 255, 0.02))',
          ...glassBackdropSx,
          boxShadow: 'inset 0 -1px 0 rgba(190, 216, 239, 0.22)',
        }}
      >
        <CardActionArea onClick={onToggle}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              px: 2,
              py: 1,
            }}
          >
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
              {plan.title === 'Development Plan' ? t('plan.developmentPlan') : plan.title} {t('plan.diffView')}
            </Typography>
            <ExpandMoreIcon
              sx={{
                transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
                transition: 'transform 0.2s',
              }}
            />
          </Box>
        </CardActionArea>
      </Box>
      <Box
        sx={{
          display: 'grid',
          gridTemplateRows: expanded ? '1fr' : '0fr',
          transition: 'grid-template-rows 0.25s ease',
        }}
      >
        <Box sx={{ overflow: 'hidden' }}>
          <CardContent sx={{ pt: 0 }}>
            <SectionTitle>{t('plan.summary')}</SectionTitle>
            <Stack direction="column" spacing={0.25}>
              {highlights.summary.map((bullet, index) => (
                <DiffTooltip
                  key={`summary-${index}`}
                  status={bullet.status}
                >
                  <Box sx={itemStatusSx(bullet.status)}>
                    <Typography variant="body2">{`- ${bullet.text}`}</Typography>
                  </Box>
                </DiffTooltip>
              ))}
            </Stack>

            <SectionTitle>{t('plan.techStack')}</SectionTitle>
            <Stack direction="column" spacing={0.5}>
              {highlights.stack.map((area, areaIndex) => (
                <Box key={`area-${areaIndex}`} sx={areaStatusSx(area.status)}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {area.area}
                  </Typography>
                  <Stack direction="column" spacing={0.25} sx={{ mt: 0.25 }}>
                    {area.options.map((option, optionIndex) => (
                      <DiffTooltip
                        key={`option-${optionIndex}`}
                        status={option.status}
                      >
                        <Box sx={itemStatusSx(option.status)}>
                          <Typography variant="body2">
                            {option.note
                              ? `${option.name} — ${option.note}`
                              : option.name}
                          </Typography>
                        </Box>
                      </DiffTooltip>
                    ))}
                  </Stack>
                </Box>
              ))}
            </Stack>

            {highlights.sections.length > 0 ? (
              <>
                <SectionTitle>{t('plan.sections')}</SectionTitle>
                {highlights.sections.map((section, index) =>
                  renderSection(section, index, t),
                )}
              </>
            ) : null}

            <SectionTitle>{t('plan.risks')}</SectionTitle>
            <Stack direction="column" spacing={0.25}>
              {highlights.risks.map((risk, index) => (
                <DiffTooltip key={`risk-${index}`} status={risk.status}>
                  <Box sx={itemStatusSx(risk.status)}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {risk.title}
                      {risk.severity ? ` [${risk.severity}]` : ''}
                    </Typography>
                    {risk.description ? (
                      <Typography variant="body2" color="text.secondary">
                        {risk.description}
                      </Typography>
                    ) : null}
                  </Box>
                </DiffTooltip>
              ))}
            </Stack>
          </CardContent>
        </Box>
      </Box>
    </Card>
  );
}