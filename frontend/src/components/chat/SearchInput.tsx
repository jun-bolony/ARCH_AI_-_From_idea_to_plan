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
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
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
        sx={{ minWidth: 200 }}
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