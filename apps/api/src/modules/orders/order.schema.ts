import { z } from 'zod';
import { OrderStatus } from '@prisma/client';

/**
 * Sanitizes input strings by stripping script/style tags with their content,
 * all HTML tags, and trimming excess whitespace.
 */
export function sanitizeText(input?: string | null): string | undefined {
  if (!input) return undefined;
  // Remove script and style tags along with their inner contents
  let clean = input
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    // Remove any remaining HTML tags
    .replace(/<[^>]*>/g, '')
    .trim();

  return clean.length > 0 ? clean : undefined;
}

export const createOrderItemSchema = z.object({
  menuItemId: z.string().min(1, 'menuItemId is required'),
  qty: z.coerce.number().int().min(1, 'qty must be at least 1').max(20, 'qty cannot exceed 20'),
  note: z
    .string()
    .max(200, 'note cannot exceed 200 characters')
    .optional()
    .transform((val) => sanitizeText(val)),
});

export const createOrderSchema = z.object({
  slug: z.string().min(1, 'Restaurant slug is required'),
  tableToken: z.string().min(16, 'tableToken must be at least 16 characters'),
  items: z
    .array(createOrderItemSchema)
    .min(1, 'Order must contain at least 1 item')
    .max(30, 'Order cannot exceed 30 line items'),
  customerNote: z
    .string()
    .max(200, 'customerNote cannot exceed 200 characters')
    .optional()
    .transform((val) => sanitizeText(val)),
  idempotencyKey: z.string().min(1, 'idempotencyKey is required'),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const patchOrderStatusSchema = z.object({
  status: z.nativeEnum(OrderStatus),
  reason: z.string().max(300).optional(),
});

export type PatchOrderStatusInput = z.infer<typeof patchOrderStatusSchema>;

export const cancelOrderCustomerSchema = z.object({
  accessToken: z.string().min(1, 'accessToken is required'),
  reason: z.string().max(200).optional(),
});

export type CancelOrderCustomerInput = z.infer<typeof cancelOrderCustomerSchema>;

export const updateSettingsSchema = z.object({
  acceptingOrders: z.boolean().optional(),
  autoAccept: z.boolean().optional(),
  taxPercent: z.number().min(0).max(100).optional(),
  showPricesToCustomer: z.boolean().optional(),
});

export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
