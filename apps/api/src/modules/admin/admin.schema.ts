import { z } from 'zod';

export const createRestaurantSchema = z.object({
  name: z.string().min(2, 'Restaurant name must be at least 2 characters'),
  slug: z
    .string()
    .min(2, 'Slug must be at least 2 characters')
    .regex(/^[a-z0-9-]+$/, 'Slug must only contain lowercase letters, numbers, and hyphens'),
  phone: z.string().min(8, 'Phone number must be at least 8 digits'),
  taxPercent: z.number().min(0).max(100).optional().default(0),
  autoAccept: z.boolean().optional().default(false),
  acceptingOrders: z.boolean().optional().default(true),
  showPricesToCustomer: z.boolean().optional().default(true),
});

export type CreateRestaurantInput = z.infer<typeof createRestaurantSchema>;

export const createOwnerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  phone: z.string().min(2, 'Phone number must be at least 2 digits'),
  password: z.string().min(2, 'Password must be at least 2 characters'),
});

export type CreateOwnerInput = z.infer<typeof createOwnerSchema>;

export const bulkCreateTablesSchema = z.object({
  count: z.coerce.number().int().min(1, 'Count must be at least 1').max(100, 'Maximum 100 tables at once'),
  prefix: z.string().optional().default('Table '),
  startingNumber: z.coerce.number().int().min(1).optional().default(1),
  capacity: z.coerce.number().int().min(1).max(30).optional().default(4),
});

export type BulkCreateTablesInput = z.infer<typeof bulkCreateTablesSchema>;

export const toggleRestaurantStatusSchema = z.object({
  isActive: z.boolean(),
});

export type ToggleRestaurantStatusInput = z.infer<typeof toggleRestaurantStatusSchema>;
