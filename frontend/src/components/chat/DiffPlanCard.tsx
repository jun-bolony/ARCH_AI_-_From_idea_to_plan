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
  Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import type { ReactNode } from 'react';
import type { ProjectPlan } from '../../types/chat';
import type {
  DiffItemStatus,
  HighlightedSection,
  PlanHighlights,
} from '../../utils/diffHighlights';

interface DiffPlanCardProps {
  plan: ProjectPlan;
  highlights: PlanHighlights;
  expanded: boolean;
  onToggle: () => void;
}

// Background / border for a block-level diff item (bullet, list item,
// risk, stack area). Uses a soft tint plus a left accent stripe.
function itemStatusSx(status: DiffItemStatus) {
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

// Background for a table cell. Uses an inset box-shadow instead of a
// border so the cell padding is not affected.
function cellStatusSx(status: DiffItemStatus) {
  if (status === 'unique') {
    return {
      bgcolor: 'rgba(255, 152, 0, 0.12)',
      boxShadow: 'inset 3px 0 0 0 #ff9800',
    };
  }
  if (status === 'different') {
    return {
      bgcolor: 'rgba(33, 150, 243, 0.12)',
      boxShadow: 'inset 3px 0 0 0 #2196f3',
    };
  }
  return {};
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
): ReactNode {
  const key = `${section.title}-${index}`;

  if (section.type === 'table') {
    return (
      <Box key={key} sx={{ mb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
            {section.title}
          </Typography>
          {section.status === 'unique' ? (
            <Chip
              size="small"
              label="unique"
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
                    {column}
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
                      {cell.text}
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
          {section.title}
        </Typography>
        {section.status === 'unique' ? (
          <Chip
            size="small"
            label="unique"
            color="warning"
            variant="outlined"
          />
        ) : null}
      </Box>
      <Stack direction="column" spacing={0.25} sx={{ mt: 0.5 }}>
        {section.items.map((item, itemIndex) => (
          <Box key={`item-${itemIndex}`} sx={itemStatusSx(item.status)}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {item.title}
            </Typography>
            {item.description ? (
              <Typography variant="body2" color="text.secondary">
                {item.description}
              </Typography>
            ) : null}
          </Box>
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
  // `plan` is part of the public contract for future use (e.g. if we
  // later want to render raw fields that are not part of highlights).
  // It is intentionally referenced here to keep the prop meaningful
  // without changing behavior.
  const planTitle = plan.summary.length > 0 ? plan.summary[0] : '';
  void planTitle;

  return (
    <Card variant="outlined">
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
            Development Plan (diff view)
          </Typography>
          <ExpandMoreIcon
            sx={{
              transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.2s',
            }}
          />
        </Box>
      </CardActionArea>
      <Box
        sx={{
          display: 'grid',
          gridTemplateRows: expanded ? '1fr' : '0fr',
          transition: 'grid-template-rows 0.25s ease',
        }}
      >
        <Box sx={{ overflow: 'hidden' }}>
          <CardContent sx={{ pt: 0 }}>
            <SectionTitle>Summary</SectionTitle>
            <Stack direction="column" spacing={0.25}>
              {highlights.summary.map((bullet, index) => (
                <Box key={`summary-${index}`} sx={itemStatusSx(bullet.status)}>
                  <Typography variant="body2">{`- ${bullet.text}`}</Typography>
                </Box>
              ))}
            </Stack>

            <SectionTitle>Tech Stack</SectionTitle>
            <Stack direction="column" spacing={0.5}>
              {highlights.stack.map((area, areaIndex) => (
                <Box key={`area-${areaIndex}`} sx={itemStatusSx(area.status)}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {area.area}
                  </Typography>
                  <Stack direction="column" spacing={0.25} sx={{ mt: 0.25 }}>
                    {area.options.map((option, optionIndex) => (
                      <Box
                        key={`option-${optionIndex}`}
                        sx={itemStatusSx(option.status)}
                      >
                        <Typography variant="body2">
                          {option.note
                            ? `${option.name} — ${option.note}`
                            : option.name}
                        </Typography>
                      </Box>
                    ))}
                  </Stack>
                </Box>
              ))}
            </Stack>

            {highlights.sections.length > 0 ? (
              <>
                <SectionTitle>Sections</SectionTitle>
                {highlights.sections.map((section, index) =>
                  renderSection(section, index),
                )}
              </>
            ) : null}

            <SectionTitle>Risks</SectionTitle>
            <Stack direction="column" spacing={0.25}>
              {highlights.risks.map((risk, index) => (
                <Box key={`risk-${index}`} sx={itemStatusSx(risk.status)}>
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
              ))}
            </Stack>

            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ display: 'block', mt: 2 }}
            >
              Orange = unique to this side, blue = same key but different
              content. Unhighlighted items are identical to the other side.
            </Typography>
          </CardContent>
        </Box>
      </Box>
    </Card>
  );
}