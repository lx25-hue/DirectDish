import pino from 'pino';
import { env } from './env';

const isTest = env.NODE_ENV === 'test' || process.env.NODE_ENV === 'test';

export const logger = pino({
  level: isTest ? 'silent' : env.LOG_LEVEL || 'info',
  formatters: {
    level: (label) => ({ level: label }),
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});

/**
 * Creates a child logger with request context
 */
export const createRequestLogger = (reqId: string, additionalContext: Record<string, any> = {}) => {
  return logger.child({
    reqId,
    ...additionalContext,
  });
};
