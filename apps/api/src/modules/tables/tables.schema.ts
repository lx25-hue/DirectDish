import { z } from 'zod';

export const createTableSchema = z.object({
  tableNumber: z.string().min(1, 'Table number is required').trim(),
  capacity: z.coerce.number().int().positive('Capacity must be a positive number').default(4),
});

export const updateTableSchema = z.object({
  tableNumber: z.string().min(1, 'Table number cannot be empty').trim().optional(),
  capacity: z.coerce.number().int().positive().optional(),
  isActive: z.boolean().optional(),
});

export type CreateTableInput = z.infer<typeof createTableSchema>;
export type UpdateTableInput = z.infer<typeof updateTableSchema>;
