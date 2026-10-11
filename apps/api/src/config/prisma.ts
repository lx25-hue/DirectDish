import { PrismaClient } from '@prisma/client';
import { logger } from '../utils/logger';

declare global {
  // eslint-disable-next-line no-var
  var __globalPrisma: PrismaClient | undefined;
}

export const prisma =
  global.__globalPrisma ||
  new PrismaClient({
    log:
      process.env.NODE_ENV === 'development'
        ? [
            { emit: 'event', level: 'query' },
            { emit: 'stdout', level: 'error' },
            { emit: 'stdout', level: 'warn' },
          ]
        : ['error'],
  });

if (process.env.NODE_ENV === 'development') {
  global.__globalPrisma = prisma;
  // Optional query logger in development
  // (prisma as any).$on('query', (e: any) => {
  //   logger.debug(`[Prisma Query] ${e.query} - ${e.duration}ms`);
  // });
}

export default prisma;
