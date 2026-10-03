import type { Request, Response, NextFunction } from 'express';
import type { AIErrorCode } from '../utils/aiError';

export const errorHandler = (
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  console.error('[Error]', err.message);

  // Preserve the HTTP status carried by the error when present (e.g.
  // body-parser uses 413 for payload-too-large and 400 for malformed
  // JSON), falling back to 500 for generic failures. This makes the
  // non-SSE error path symmetric with the SSE error path: both carry a
  // stable machine-readable code that the client maps to a friendly
  // message via formatErrorMessage().
  const rawStatus = (err as { status?: number }).status;
  const status =
    typeof rawStatus === 'number' && rawStatus >= 400 && rawStatus <= 599
      ? rawStatus
      : 500;

  let code: AIErrorCode = 'UNKNOWN';
  if (status === 400 || status === 413) {
    code = 'BAD_REQUEST';
  } else if (status === 429) {
    code = 'RATE_LIMITED';
  }

  res.status(status).json({
    success: false,
    message: err.message || 'Internal Server Error',
    code,
  });
};