import { z } from 'zod';

export const publicMenuQuerySchema = z.object({
  token: z.string().min(1, 'Table QR token is required'),
});

export const publicMenuParamsSchema = z.object({
  slug: z.string().min(1, 'Restaurant slug is required').trim(),
});
