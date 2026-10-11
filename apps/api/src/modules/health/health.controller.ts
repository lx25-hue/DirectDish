import { Request, Response } from 'express';
import { prisma } from '../../config/prisma';
import { checkRedisHealth } from '../../realtime/socket';

/**
 * Liveness probe: GET /health
 * Fast in-memory check to confirm process is running and event loop is responsive.
 */
export const getHealth = (_req: Request, res: Response) => {
  return res.status(200).json({
    status: 'ok',
    time: new Date().toISOString(),
  });
};

/**
 * Readiness probe: GET /ready
 * Deep dependency check: verifies PostgreSQL database and Redis are reachable.
 * Returns 200 when ready to accept traffic, 503 when dependencies are failing.
 */
export const getReady = async (_req: Request, res: Response) => {
  let dbOk = false;
  let redisOk = false;
  let dbError: string | null = null;
  let redisError: string | null = null;

  try {
    await prisma.$queryRaw`SELECT 1`;
    dbOk = true;
  } catch (err: unknown) {
    dbOk = false;
    dbError = err instanceof Error ? err.message : 'Database ping failed';
  }

  try {
    redisOk = await checkRedisHealth();
    if (!redisOk) {
      redisError = 'Redis ping returned non-PONG or failed to connect';
    }
  } catch (err: unknown) {
    redisOk = false;
    redisError = err instanceof Error ? err.message : 'Redis check failed';
  }

  const isReady = dbOk && redisOk;
  const statusCode = isReady ? 200 : 503;

  return res.status(statusCode).json({
    status: isReady ? 'ready' : 'unhealthy',
    time: new Date().toISOString(),
    checks: {
      database: {
        status: dbOk ? 'healthy' : 'unhealthy',
        ...(dbError ? { error: dbError } : {}),
      },
      redis: {
        status: redisOk ? 'healthy' : 'unhealthy',
        ...(redisError ? { error: redisError } : {}),
      },
    },
  });
};
