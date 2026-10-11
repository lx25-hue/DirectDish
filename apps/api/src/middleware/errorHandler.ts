import { Request, Response, NextFunction } from 'express';
import { captureException } from '../config/sentry';

export interface AppError extends Error {
  statusCode?: number;
  details?: unknown;
}

export const errorHandler = (
  err: AppError,
  req: Request,
  res: Response,
  _next: NextFunction
) => {
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  // Structured logging with request context
  req.log?.error(
    {
      err,
      statusCode,
      stack: err.stack,
      reqId: req.id,
      restaurantId: req.user?.restaurantId,
    },
    `[Error] ${statusCode} - ${message}`
  );

  // Send to Sentry if 500 or uncaught
  if (statusCode >= 500) {
    captureException(err, {
      reqId: req.id,
      url: req.originalUrl,
      method: req.method,
      restaurantId: req.user?.restaurantId,
      userId: req.user?.userId,
    });
  }

  res.status(statusCode).json({
    status: 'error',
    statusCode,
    message,
    reqId: req.id,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack, details: err.details }),
  });
};
