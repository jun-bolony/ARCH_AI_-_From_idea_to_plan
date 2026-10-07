// frontend/src/components/chat/MermaidViewerDialog.tsx
//
// Modal viewer for a Mermaid architecture diagram. The heavy mermaid
// library is loaded lazily by the nested MermaidDiagram component, so
// opening this dialog is the only action that triggers its download.
//
// The dialog is presentational: it receives the pre-rendered Mermaid
// source (produced by planToMermaid in utils/exportFormats.ts) and
// forwards it to the diagram renderer. When "code" is null, a
// placeholder message is shown instead.

import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from '@mui/material';
import MermaidDiagram from './MermaidDiagram';

interface MermaidViewerDialogProps {
  open: boolean;
  onClose: () => void;
  code: string | null;
}

export default function MermaidViewerDialog({
  open,
  onClose,
  code,
}: MermaidViewerDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="lg"
      fullWidth
      aria-labelledby="mermaid-viewer-dialog-title"
    >
      <DialogTitle id="mermaid-viewer-dialog-title">
        Architecture diagram
      </DialogTitle>
      <DialogContent dividers>
        {code ? (
          <MermaidDiagram code={code} />
        ) : (
          <Box sx={{ py: 4, textAlign: 'center' }}>
            <Typography color="text.secondary">
              No diagram available.
            </Typography>
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}