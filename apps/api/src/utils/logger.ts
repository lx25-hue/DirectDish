import { logger as pinoLogger } from '../config/logger';

export const logger = {
  info: (message: string, ...meta: unknown[]) => {
    if (meta.length > 0) {
      pinoLogger.info({ meta }, message);
    } else {
      pinoLogger.info(message);
    }
  },
  warn: (message: string, ...meta: unknown[]) => {
    if (meta.length > 0) {
      pinoLogger.warn({ meta }, message);
    } else {
      pinoLogger.warn(message);
    }
  },
  error: (message: string, ...meta: unknown[]) => {
    if (meta.length > 0) {
      pinoLogger.error({ meta }, message);
    } else {
      pinoLogger.error(message);
    }
  },
  debug: (message: string, ...meta: unknown[]) => {
    if (meta.length > 0) {
      pinoLogger.debug({ meta }, message);
    } else {
      pinoLogger.debug(message);
    }
  },
};

export { pinoLogger };
