import { env } from './env';
import { logger } from './logger';

let Sentry: typeof import('@sentry/node') | null = null;

export const initSentry = async () => {
  if (!env.SENTRY_DSN) {
    logger.debug('Sentry DSN not provided; Sentry error tracking disabled.');
    return;
  }

  try {
    Sentry = await import('@sentry/node');
    Sentry.init({
      dsn: env.SENTRY_DSN,
      environment: env.NODE_ENV,
      tracesSampleRate: env.NODE_ENV === 'production' ? 0.2 : 1.0,
    });
    logger.info({ dsn: env.SENTRY_DSN }, 'Sentry initialized successfully for API backend.');
  } catch (err) {
    logger.warn({ err }, 'Failed to initialize Sentry; running without remote tracking.');
  }
};

export const captureException = (error: unknown, context?: Record<string, any>) => {
  const sentryInstance = Sentry;
  if (env.SENTRY_DSN && sentryInstance) {
    sentryInstance.withScope((scope) => {
      if (context) {
        if (context.reqId) scope.setTag('reqId', context.reqId);
        if (context.restaurantId) scope.setTag('restaurantId', context.restaurantId);
        if (context.userId) scope.setUser({ id: context.userId });
        scope.setExtras(context);
      }
      sentryInstance.captureException(error);
    });
  }
};
