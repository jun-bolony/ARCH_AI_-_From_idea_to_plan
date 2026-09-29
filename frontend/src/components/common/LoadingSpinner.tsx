// Reusable loading spinner.
//
// When fullScreen is true, the spinner is centered inside a full-height
// flex container so it can be used as a page-level placeholder (for
// example, as the Suspense fallback for React.lazy routes). Otherwise
// it renders just the bare CircularProgress for inline usage.
import { Box, CircularProgress } from '@mui/material';
import type { ReactNode } from 'react';

interface LoadingSpinnerProps {
  size?: number;
  fullScreen?: boolean;
  label?: string;
}

function LoadingSpinner({
  size = 40,
  fullScreen = false,
  label,
}: LoadingSpinnerProps): ReactNode {
  const spinner = (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 1.5,
      }}
    >
      <CircularProgress size={size} />
      {label ? (
        <Box component="span" sx={{ color: 'text.secondary', fontSize: 14 }}>
          {label}
        </Box>
      ) : null}
    </Box>
  );

  if (!fullScreen) {
    return spinner;
  }

  return (
    <Box
      sx={{
        flex: 1,
        minHeight: 0,
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {spinner}
    </Box>
  );
}

export default LoadingSpinner;