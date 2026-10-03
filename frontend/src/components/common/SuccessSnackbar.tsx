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

import { Alert, Snackbar } from '@mui/material';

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
    <Snackbar
      key={message}
      open={open}
      autoHideDuration={autoHideDuration}
      onClose={onClose}
      anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
    >
      <Alert
        onClose={onClose}
        severity="success"
        variant="filled"
        sx={{ width: '100%' }}
      >
        {message}
      </Alert>
    </Snackbar>
  );
}