// Cold-start screen shown while the backend is still waking up on
// Render. Displays an indeterminate progress bar and a live seconds
// counter so the user understands that the delay is expected.
import { Box, LinearProgress, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { useLanguage } from '../../context/LanguageContext';

interface WakeUpScreenProps {
  elapsedSeconds: number;
}

function WakeUpScreen({ elapsedSeconds }: WakeUpScreenProps): ReactNode {
  const { t } = useLanguage();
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
          {t('wakeUp.title')}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {t('wakeUp.description')}
        </Typography>
        <LinearProgress variant="indeterminate" />
        <Typography variant="caption" color="text.secondary">
          {t('wakeUp.waiting', { seconds: elapsedSeconds })}
        </Typography>
      </Box>
    </Box>
  );
}

export default WakeUpScreen;