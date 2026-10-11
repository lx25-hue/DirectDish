import { z } from 'zod';

export const restaurantSettingsSchema = z.object({
  acceptingOrders: z.boolean().default(true),
  autoAccept: z.boolean().default(false),
  taxPercent: z.coerce.number().min(0).max(100).default(0),
  showPricesToCustomer: z.boolean().default(true),
});

export type RestaurantSettings = z.infer<typeof restaurantSettingsSchema>;

export const defaultRestaurantSettings: RestaurantSettings = {
  acceptingOrders: true,
  autoAccept: false,
  taxPercent: 0,
  showPricesToCustomer: true,
};

export const updateRestaurantSettingsSchema = z.object({
  acceptingOrders: z.boolean().optional(),
  autoAccept: z.boolean().optional(),
  taxPercent: z.coerce.number().min(0).max(100).optional(),
  showPricesToCustomer: z.boolean().optional(),
});
