// frontend/src/components/chat/FilterSidebar.tsx
//
// Left-hand filter panel for the chat feed. The panel is a purely
// presentational MUI Drawer: it owns no application state and does
// not touch messages, sessionStorage or the API conversation.
// Filters are applied by ChatPage to the rendered rows; hiding a
// turn hides both the user request and every assistant reply that
// belongs to it.
//
// The panel is closed automatically when a new stream starts so that
// an in-flight response is never hidden by a stale filter.
//
// Controls:
//   - Feedback radio group (any / liked / disliked / unrated)
//   - Mode radio group (any / single / compare)
//   - Integrity radio group (any / complete / orphaned)
//   - Model checkbox list (only models actually present in the
//     session are offered)
//   - Min / max total tokens per turn (numeric text fields)
//   - Footer with a "X / Y turns" counter and a Reset button

import {
  Box,
  Button,
  Checkbox,
  Divider,
  Drawer,
  FormControlLabel,
  FormGroup,
  IconButton,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import type {
  ChatFilters,
  FeedbackFilter,
  IntegrityFilter,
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
}

function FilterSidebar({
  open,
  onClose,
  filters,
  onChange,
  availableModels,
  resultCount,
  totalCount,
}: FilterSidebarProps) {
  const handleFeedbackChange = (value: FeedbackFilter): void => {
    onChange({ ...filters, feedback: value });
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

  const handleMinTokensChange = (raw: string): void => {
    if (raw === '') {
      onChange({ ...filters, minTokens: null });
      return;
    }
    const parsed = Number(raw);
    onChange({
      ...filters,
      minTokens: Number.isFinite(parsed) && parsed >= 0 ? parsed : null,
    });
  };

  const handleMaxTokensChange = (raw: string): void => {
    if (raw === '') {
      onChange({ ...filters, maxTokens: null });
      return;
    }
    const parsed = Number(raw);
    onChange({
      ...filters,
      maxTokens: Number.isFinite(parsed) && parsed >= 0 ? parsed : null,
    });
  };

  const handleReset = (): void => {
    onChange({ ...DEFAULT_FILTERS });
  };

  return (
    <Drawer anchor="left" open={open} onClose={onClose}>
      <Box
        sx={{
          width: { xs: '85vw', sm: 340 },
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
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

          <Box>
            <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
              Total tokens per turn
            </Typography>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField
                size="small"
                type="number"
                label="Min"
                value={filters.minTokens ?? ''}
                onChange={(event) => handleMinTokensChange(event.target.value)}
                slotProps={{ htmlInput: { min: 0 } }}
                fullWidth
              />
              <TextField
                size="small"
                type="number"
                label="Max"
                value={filters.maxTokens ?? ''}
                onChange={(event) => handleMaxTokensChange(event.target.value)}
                slotProps={{ htmlInput: { min: 0 } }}
                fullWidth
              />
            </Box>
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
    </Drawer>
  );
}

export default FilterSidebar;