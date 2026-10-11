import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { logger } from '../config/logger';

export const requestLogger = (req: Request, res: Response, next: NextFunction) => {
  // Extract or generate request ID
  const incomingReqId = req.headers['x-request-id'];
  const reqId =
    typeof incomingReqId === 'string' && incomingReqId.trim().length > 0
      ? incomingReqId.trim()
      : crypto.randomUUID();

  req.id = reqId;
  res.setHeader('X-Request-Id', reqId);

  // Attach structured child logger to request
  req.log = logger.child({
    reqId,
  });

  const startTime = process.hrtime.bigint();

  // Log response when request finishes
  res.on('finish', () => {
    const endTime = process.hrtime.bigint();
    const durationMs = Number((endTime - startTime) / 1000000n);

    const logData = {
      reqId,
      method: req.method,
      url: req.originalUrl,
      statusCode: res.statusCode,
      durationMs,
      ip:
        (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
        req.socket.remoteAddress ||
        req.ip,
      userAgent: req.headers['user-agent'] || undefined,
      restaurantId: req.user?.restaurantId || undefined,
      userId: req.user?.userId || undefined,
    };

    if (res.statusCode >= 500) {
      req.log?.error(logData, `[HTTP] ${req.method} ${req.originalUrl} ${res.statusCode} - ${durationMs}ms`);
    } else if (res.statusCode >= 400) {
      req.log?.warn(logData, `[HTTP] ${req.method} ${req.originalUrl} ${res.statusCode} - ${durationMs}ms`);
    } else {
      req.log?.info(logData, `[HTTP] ${req.method} ${req.originalUrl} ${res.statusCode} - ${durationMs}ms`);
    }
  });

  next();
};
