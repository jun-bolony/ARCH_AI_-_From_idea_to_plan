// frontend/src/components/chat/ScrollToBottomButton.tsx
//
// Floating action button anchored to the bottom-right area of the
// viewport. Rendered by ChatPage when the message feed is scrolled away
// from its bottom edge. Clicking it smooth-scrolls the feed back to the
// bottom. The button is purely presentational: visibility and the click
// handler are owned by ChatPage.
//
// v0.17.3: shifted left (right 24 -> 64) and down closer to the input
// (mb 2 -> 0.5) per layout request.

import { Fab, Tooltip } from '@mui/material';
import KeyboardDoubleArrowDownIcon from '@mui/icons-material/KeyboardDoubleArrowDown';
import { GLASS_SURFACE_OPACITY, glassBackdropSx } from '../../styles/glass';
import { useLanguage } from '../../context/LanguageContext';

interface ScrollToBottomButtonProps {
  visible: boolean;
  onClick: () => void;
}

export default function ScrollToBottomButton({
  visible,
  onClick,
}: ScrollToBottomButtonProps) {
  const { t } = useLanguage();
  if (!visible) {
    return null;
  }

  return (
    <Tooltip title={t('chat.scrollToBottom')} placement="left">
      <Fab
        size="small"
        onClick={onClick}
        aria-label={t('chat.scrollToBottom')}
        sx={{
          position: 'absolute',
          right: 75,
          bottom: '100%',
          mb: 0.1,
          zIndex: (theme) => theme.zIndex.speedDial,
          color: '#ffffff',
          backgroundColor: `rgba(14, 39, 64, ${GLASS_SURFACE_OPACITY})`,
          backgroundImage:
            'linear-gradient(135deg, rgba(255, 255, 255, 0.12), rgba(255, 255, 255, 0.025))',
          ...glassBackdropSx,
          border: '1px solid rgba(190, 216, 239, 0.2)',
          boxShadow: [
            '0 8px 24px rgba(0, 10, 26, 0.3)',
            'inset 0 0 0 1px rgba(190, 216, 239, 0.12)',
            'inset 0 1px 0 rgba(255, 255, 255, 0.14)',
          ].join(', '),
          '& .MuiSvgIcon-root': {
            color: '#ffffff',
          },
          '&:hover': {
            backgroundColor: 'rgba(24, 52, 80, 0.62)',
            backgroundImage:
              'linear-gradient(135deg, rgba(255, 255, 255, 0.16), rgba(255, 255, 255, 0.04))',
          },
        }}
      >
        <KeyboardDoubleArrowDownIcon />
      </Fab>
    </Tooltip>
  );
}