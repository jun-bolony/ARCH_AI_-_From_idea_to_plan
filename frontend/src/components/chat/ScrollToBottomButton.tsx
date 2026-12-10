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

interface ScrollToBottomButtonProps {
  visible: boolean;
  onClick: () => void;
}

export default function ScrollToBottomButton({
  visible,
  onClick,
}: ScrollToBottomButtonProps) {
  if (!visible) {
    return null;
  }

  return (
    <Tooltip title="Scroll to bottom" placement="left">
      <Fab
        size="small"
        color="primary"
        onClick={onClick}
        aria-label="Scroll to bottom"
        sx={{
          position: 'absolute',
          right: 75,
          bottom: '100%',
          mb: 0.1,
          zIndex: (theme) => theme.zIndex.speedDial,
        }}
      >
        <KeyboardDoubleArrowDownIcon />
      </Fab>
    </Tooltip>
  );
}