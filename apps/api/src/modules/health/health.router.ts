import { Router } from 'express';
import { getHealth, getReady } from './health.controller';

export const healthRouter = Router();

// Liveness probe (HTTP 200)
healthRouter.get('/health', getHealth);

// Readiness probe (checks PostgreSQL DB and Redis connectivity - HTTP 200/503)
healthRouter.get('/ready', getReady);
