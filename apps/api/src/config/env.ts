import path from 'path';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), 'apps/api/.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().default(4000),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    REDIS_URL: z.string().min(1, 'REDIS_URL is required'),
    WEB_URL: z.string().min(1, 'WEB_URL is required').default('http://localhost:3000'),
    CORS_ORIGIN: z.string().optional(),
    JWT_SECRET: z.string().optional(),
    JWT_ACCESS_SECRET: z.string().optional(),
    JWT_REFRESH_SECRET: z.string().optional(),
    SESSION_AUTO_CLOSE_HOURS: z.coerce.number().default(4),
    LOG_LEVEL: z.string().default('info'),
    SENTRY_DSN: z.string().optional(),
  })
  .transform((val) => {
    const jwtAccess =
      val.JWT_ACCESS_SECRET || val.JWT_SECRET || 'tablepay-default-access-secret-for-dev';
    const jwtRefresh =
      val.JWT_REFRESH_SECRET || val.JWT_SECRET || 'tablepay-default-refresh-secret-for-dev';
    const corsOrigin = val.CORS_ORIGIN || val.WEB_URL;
    return {
      ...val,
      JWT_ACCESS_SECRET: jwtAccess,
      JWT_REFRESH_SECRET: jwtRefresh,
      JWT_SECRET: val.JWT_SECRET || jwtAccess,
      CORS_ORIGIN: corsOrigin,
    };
  })
  .refine(
    (val) => {
      // In production, enforce non-empty JWT secrets
      if (val.NODE_ENV === 'production') {
        return (
          val.JWT_ACCESS_SECRET !== 'tablepay-default-access-secret-for-dev' &&
          val.JWT_REFRESH_SECRET !== 'tablepay-default-refresh-secret-for-dev'
        );
      }
      return true;
    },
    {
      message:
        'In production, JWT_ACCESS_SECRET and JWT_REFRESH_SECRET (or JWT_SECRET) must be set to strong random secrets.',
      path: ['JWT_ACCESS_SECRET'],
    }
  );

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('\n❌ Fatal: Invalid or missing environment variables:');
  parsed.error.issues.forEach((issue) => {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  });
  console.error('\nPlease verify your .env file matches .env.example\n');
  process.exit(1);
}

export type Env = z.infer<typeof envSchema>;
export const env = parsed.data;
