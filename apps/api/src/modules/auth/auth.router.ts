import { Router } from 'express';
import { authController } from './auth.controller';
import { loginRateLimiter } from '../../middleware/rateLimiter';
import { requireAuth } from '../../middleware/auth';

export const authRouter = Router();

// Public routes
authRouter.post('/login', loginRateLimiter, (req, res, next) =>
  authController.login(req, res, next)
);

authRouter.post('/refresh', (req, res, next) =>
  authController.refresh(req, res, next)
);

authRouter.post('/logout', (req, res) =>
  authController.logout(req, res)
);

// Protected routes (demonstrates requireAuth and user attachment)
authRouter.get('/me', requireAuth, (req, res) =>
  authController.getMe(req, res)
);
