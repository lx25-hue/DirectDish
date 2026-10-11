import rateLimit from 'express-rate-limit';

/**
 * Rate limiter for login attempts: 5 requests per 1 minute per IP
 */
export const loginRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute window
  max: 5,              // Limit each IP to 5 requests per windowMs
  standardHeaders: true, // Return rate limit info in `RateLimit-*` headers
  legacyHeaders: false,  // Disable `X-RateLimit-*` headers
  message: {
    status: 'error',
    statusCode: 429,
    message: 'Too many login attempts from this IP. Please try again after 60 seconds.',
  },
});
