import { z } from 'zod';

export const loginSchema = z.object({
  phone: z
    .string({ required_error: 'Phone number is required' })
    .min(2, 'Phone number must be provided')
    .trim(),
  password: z
    .string({ required_error: 'Password is required' })
    .min(2, 'Password must be at least 2 characters'),
});

export type LoginInput = z.infer<typeof loginSchema>;
