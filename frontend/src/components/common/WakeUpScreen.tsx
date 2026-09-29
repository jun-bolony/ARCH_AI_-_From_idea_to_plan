// Cold-start screen shown while the backend is still waking up on
// Render. Displays an indeterminate progress bar and a live seconds
// counter so the user understands that the delay is expected.
import { Box, LinearProgress, Typography } from '@mui/material';
import type { ReactNode } from 'react';

interface WakeUpScreenProps {
  elapsedSeconds: number;
}

function WakeUpScreen({ elapsedSeconds }: WakeUpScreenProps): ReactNode {
  return (
    <Box
      sx={{
        flex: 1,
        minHeight: 0,
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        px: 3,
      }}
    >
      <Box
        sx={{
          width: '100%',
          maxWidth: 420,
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
          textAlign: 'center',
        }}
      >
        <Typography variant="h6" component="h2" sx={{ fontWeight: 600 }}>
          Waking up the backend...
        </Typography>
        <Typography variant="body2" color="text.secondary">
          The server is starting. This usually takes a few seconds on the
          first request after a period of inactivity.
        </Typography>
        <LinearProgress variant="indeterminate" />
        <Typography variant="caption" color="text.secondary">
          Waiting: {elapsedSeconds}s
        </Typography>
      </Box>
    </Box>
  );
}

export default WakeUpScreen;