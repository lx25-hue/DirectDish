import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { publicController } from './public.controller';

export const publicRouter = Router();

/**
 * Abuse Protection: Rate limit per IP (10 orders per 10 minutes)
 */
export const publicOrderIpRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 10,
  skip: () => process.env.NODE_ENV === 'test',
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    code: 'IP_RATE_LIMIT_EXCEEDED',
    message: 'Too many orders placed from this IP address. Please try again after a few minutes.',
  },
});

/**
 * Abuse Protection: Rate limit for public menu lookups (60 requests per 1 minute per IP)
 * Prevents automated QR token enumeration and scraping.
 */
export const publicMenuIpRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 60,
  skip: () => process.env.NODE_ENV === 'test',
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    code: 'RATE_LIMIT_EXCEEDED',
    message: 'Too many requests. Please slow down and try again shortly.',
  },
});

// Public menu endpoint: GET /public/restaurants/:slug/menu?token=...
publicRouter.get('/restaurants/:slug/menu', publicMenuIpRateLimiter, (req, res) =>
  publicController.getMenu(req, res)
);

// Public order creation: POST /public/orders
publicRouter.post('/orders', publicOrderIpRateLimiter, (req, res) =>
  publicController.createOrder(req, res)
);

// Public table orders: GET /public/table-orders?slug=&token=
publicRouter.get('/table-orders', publicMenuIpRateLimiter, (req, res) =>
  publicController.getTableOrders(req, res)
);

// Public table orders catch-up polling: GET /public/table-orders/since?slug=&token=&cursor=
publicRouter.get('/table-orders/since', publicMenuIpRateLimiter, (req, res) =>
  publicController.getTableOrdersSince(req, res)
);

// Public order status check: GET /public/orders/:id?t=accessToken
publicRouter.get('/orders/:id', (req, res) =>
  publicController.getOrder(req, res)
);

// Customer order cancellation: POST /public/orders/:id/cancel
publicRouter.post('/orders/:id/cancel', (req, res) =>
  publicController.cancelOrder(req, res)
);
