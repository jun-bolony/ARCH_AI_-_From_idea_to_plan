// Top-level React error boundary.
//
// Catches rendering errors anywhere below it and renders a friendly
// fallback instead of a blank screen. Errors are logged to the console
// for diagnostics. The fallback deliberately does not use the router
// context (reload is the recovery action), so this boundary can safely
// wrap BrowserRouter without worrying about context availability.
import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { Box, Button, Paper, Typography } from '@mui/material';
import type { TranslateFunction } from '../../context/LanguageContext';

interface ErrorBoundaryProps {
  children: ReactNode;
  t: TranslateFunction;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ErrorBoundary caught an error:', error, info);
  }

  handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <Box
          sx={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            p: 3,
          }}
        >
          <Paper
            variant="outlined"
            sx={{ p: 4, maxWidth: 520, width: '100%' }}
          >
            <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>
              {this.props.t('errorBoundary.title')}
            </Typography>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ mb: 3 }}
            >
              {this.props.t('errorBoundary.description')}
            </Typography>
            {this.state.message ? (
              <Typography
                variant="caption"
                component="pre"
                sx={{
                  display: 'block',
                  p: 1.5,
                  mb: 3,
                  bgcolor: 'action.hover',
                  borderRadius: 1,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
              >
                {this.state.message}
              </Typography>
            ) : null}
            <Button variant="contained" onClick={this.handleReload}>
              {this.props.t('errorBoundary.reload')}
            </Button>
          </Paper>
        </Box>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;