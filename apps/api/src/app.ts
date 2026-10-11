import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import { requestLogger } from './middleware/requestLogger';
import { errorHandler } from './middleware/errorHandler';
import { healthRouter } from './modules/health/health.router';
import { authRouter } from './modules/auth/auth.router';
import { ordersRouter } from './modules/orders/order.router';
import { menuRouter } from './modules/menu/menu.router';
import { tablesRouter } from './modules/tables/tables.router';
import { publicRouter } from './modules/public/public.router';
import { sessionsRouter } from './modules/sessions/sessions.router';
import { settingsRouter } from './modules/settings/settings.router';
import { adminRouter } from './modules/admin/admin.router';
import { staffRouter } from './modules/staff/staff.router';

export const createApp = (): Application => {
  const app = express();

  // Trust proxy for PaaS (Render, Railway, Fly.io, Cloudflare)
  app.set('trust proxy', 1);

  // HTTPS-only enforcement in production
  if (env.NODE_ENV === 'production') {
    app.use((req: Request, res: Response, next) => {
      if (!req.secure && req.headers['x-forwarded-proto'] !== 'https') {
        return res.redirect(301, `https://${req.headers.host}${req.url}`);
      }
      next();
    });
  }

  // Security headers with Helmet
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' }, // Allows image/QR embeds
      hsts:
        env.NODE_ENV === 'production'
          ? { maxAge: 31536000, includeSubDomains: true, preload: true }
          : false,
    })
  );

  // CORS strictly limited to WEB_URL with credentials support
  const allowedOrigin = env.WEB_URL;
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (curl, mobile apps, health probes) or non-production
        if (!origin || env.NODE_ENV !== 'production') {
          return callback(null, true);
        }
        if (origin === allowedOrigin) {
          return callback(null, true);
        }
        return callback(
          new Error(
            `CORS policy violation: Origin '${origin}' is not authorized. Allowed origin: '${allowedOrigin}'`
          )
        );
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
      exposedHeaders: ['X-Request-Id'],
    })
  );
  app.use(cookieParser());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(requestLogger);

  // Health check routes
  app.use(healthRouter);
  app.use('/api', healthRouter);

  // Public customer routes (table menu lookup)
  app.use('/public', publicRouter);
  app.use('/api/public', publicRouter);

  // Auth module routes
  app.use('/auth', authRouter);
  app.use('/api/auth', authRouter);

  // Restaurant-side modules (all requireAuth & tenant-scoped)
  app.use('/menu', menuRouter);
  app.use('/api/menu', menuRouter);

  app.use('/tables', tablesRouter);
  app.use('/api/tables', tablesRouter);

  app.use('/orders', ordersRouter);
  app.use('/api/orders', ordersRouter);

  app.use('/sessions', sessionsRouter);
  app.use('/api/sessions', sessionsRouter);

  app.use('/settings', settingsRouter);
  app.use('/api/settings', settingsRouter);

  app.use('/staff', staffRouter);
  app.use('/api/staff', staffRouter);

  // Super-admin platform management (protected by Role.SUPER_ADMIN)
  app.use('/admin', adminRouter);
  app.use('/api/admin', adminRouter);

  // 404 fallback
  app.use((req: Request, res: Response) => {
    res.status(404).json({
      status: 'error',
      message: `Route not found: ${req.method} ${req.originalUrl}`,
    });
  });

  // Global Error Handling
  app.use(errorHandler);

  return app;
};
