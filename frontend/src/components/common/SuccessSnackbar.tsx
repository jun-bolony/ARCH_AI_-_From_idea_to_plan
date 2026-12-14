// frontend/src/components/common/SuccessSnackbar.tsx
//
// Success notification snackbar. Mirrors ErrorSnackbar but uses the MUI
// "success" severity so the user can visually distinguish a positive
// outcome (a file was exported, a session was imported) from a failure.
//
// Rendered by ChatPage, which owns the success message string and
// clears it when the snackbar auto-hides or the user dismisses it. The
// message is deliberately kept as a plain string prop: all formatting
// (filename quoting, pluralization of "messages") happens at the call
// site, so this component stays purely presentational.
//
// The Snackbar is keyed on the message so that a new notification
// restarts the auto-hide timer and re-runs the enter transition instead
// of silently reusing the previous timer. This keeps back-to-back
// exports (or an export followed quickly by an import) visible for the
// full duration each.
//
// Position: top-center. Success notifications and errors are shown in
// different corners so the two snackbars can never hide each other.
// The top margin moves success notifications 30px below the default position
// while preserving MUI responsive anchoring and the existing transition.
// A Portal places the snackbar outside clipped application containers, and
// the explicit z-index keeps it above modal dialogs.

import { Alert, Snackbar } from '@mui/material';
import Portal from '@mui/material/Portal';

const SUCCESS_SNACKBAR_BACKGROUND_COLOR = '#C1E9FF';
const SUCCESS_SNACKBAR_TEXT_COLOR = '#17324f';

interface SuccessSnackbarProps {
  open: boolean;
  message: string;
  onClose: () => void;
  autoHideDuration?: number;
}

export default function SuccessSnackbar({
  open,
  message,
  onClose,
  autoHideDuration = 4000,
}: SuccessSnackbarProps) {
  return (
    <Portal>
      <Snackbar
        key={message}
        open={open}
        autoHideDuration={autoHideDuration}
        onClose={onClose}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        sx={{
          marginTop: '30px',
          zIndex: (theme) =>
            Math.max(theme.zIndex.snackbar, theme.zIndex.modal + 1),
        }}
      >
        <Alert
          onClose={onClose}
          severity="success"
          variant="filled"
          sx={{
            width: '100%',
            '&.MuiAlert-filled.MuiAlert-colorSuccess': {
              backgroundColor: SUCCESS_SNACKBAR_BACKGROUND_COLOR,
              backgroundImage: 'none',
              color: SUCCESS_SNACKBAR_TEXT_COLOR,
            },
            '& .MuiAlert-icon, & .MuiAlert-action': {
              color: SUCCESS_SNACKBAR_TEXT_COLOR,
            },
          }}
        >
          {message}
        </Alert>
      </Snackbar>
    </Portal>
  );
}
