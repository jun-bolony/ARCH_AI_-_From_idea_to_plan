// frontend/src/components/chat/SearchInput.tsx
//
// Header search input for the chat feed. The Search Session feature is
// a NON-DESTRUCTIVE navigator: typing a query never hides messages. It
// highlights matches in place, surfaces a counter and prev/next
// controls, and (through ChatPage) drives the match bar that sits
// immediately to the left of the navigation rail.
//
// The input owns no application state: the query, the current match
// index and the total match count all live in ChatPage. Prev/next
// clicks are forwarded as callbacks.
//
// Focus behaviour: focusing the input selects the full current value,
// so the user can immediately overwrite / delete it without manual
// selection.

import type { ReactNode } from 'react';
import {
  Box,
  IconButton,
  InputAdornment,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import SearchIcon from '@mui/icons-material/Search';
import { GLASS_SURFACE_OPACITY, glassBackdropSx } from '../../styles/glass';

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  // Zero-based index of the currently highlighted match.
  currentIndex: number;
  // Total number of matches in the visible feed (0 when no query or no
  // matches).
  totalMatches: number;
  onPrev: () => void;
  onNext: () => void;
}

function SearchInput({
  value,
  onChange,
  currentIndex,
  totalMatches,
  onPrev,
  onNext,
}: SearchInputProps): ReactNode {
  const hasQuery = value.trim().length > 0;
  const displayCounter =
    totalMatches > 0
      ? `${currentIndex + 1} / ${totalMatches}`
      : '0 / 0';

  return (
    <Box
      sx={{
        // Keep expanded search controls above the adjacent chat area.
        position: 'relative',
        zIndex: 1,
        display: 'flex',
        alignItems: 'center',
        gap: 0.5,
      }}
    >
      <TextField
        size="small"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search session"
        onFocus={(event) => event.target.select()}
        slotProps={{
          htmlInput: { 'aria-label': 'Search session' },
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
          },
        }}
        sx={{
          width: hasQuery ? 210 : 36,
          minWidth: 36,
          flexShrink: 0,
          transition: 'width 260ms cubic-bezier(0.2, 0.8, 0.2, 1)',
          '&:hover, &:focus-within': { width: 210 },
          '& .MuiOutlinedInput-root': {
            height: 34,
            px: 0,
            borderRadius: '4px',
            color: '#f4f8fc',
            backgroundColor: `rgba(12, 34, 58, ${GLASS_SURFACE_OPACITY})`,
            ...glassBackdropSx,
            boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.08)',
            transition: 'background-color 180ms ease',
            '& fieldset': {
              borderColor: 'rgba(169, 198, 226, 0.58)',
            },
            '&:hover fieldset': {
              borderColor: 'rgba(199, 221, 241, 0.88)',
            },
            '&.Mui-focused fieldset': {
              borderColor: '#a9d7fa',
              borderWidth: '1px',
            },
          },
          '& .MuiInputAdornment-root': {
            mx: 1,
            color: '#eef5fc',
          },
          '& .MuiInputBase-input': {
            minWidth: 0,
            py: 0.75,
            pr: 1,
            pl: 0,
            opacity: hasQuery ? 1 : 0,
            transition: 'opacity 150ms ease',
          },
          '&:hover .MuiInputBase-input, &:focus-within .MuiInputBase-input': {
            opacity: 1,
          },
          '& .MuiInputBase-input::placeholder': {
            color: 'rgba(229, 239, 249, 0.68)',
            opacity: 1,
          },
        }}
      />
      {hasQuery ? (
        <>
          <Typography
            variant="caption"
            sx={{
              minWidth: 44,
              textAlign: 'center',
              color:
                totalMatches > 0 ? 'text.primary' : 'text.disabled',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {displayCounter}
          </Typography>
          <Tooltip title="Previous match">
            <span>
              <IconButton
                size="small"
                onClick={onPrev}
                disabled={totalMatches === 0}
                aria-label="Previous match"
              >
                <KeyboardArrowUpIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Next match">
            <span>
              <IconButton
                size="small"
                onClick={onNext}
                disabled={totalMatches === 0}
                aria-label="Next match"
              >
                <KeyboardArrowDownIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        </>
      ) : null}
    </Box>
  );
}

export default SearchInput;