import { z } from 'zod';

// Category Schemas
export const createCategorySchema = z.object({
  name: z.string().min(1, 'Category name is required').trim(),
  displayOrder: z.coerce.number().int().default(0),
});

export const updateCategorySchema = z.object({
  name: z.string().min(1, 'Category name cannot be empty').trim().optional(),
  displayOrder: z.coerce.number().int().optional(),
  isActive: z.boolean().optional(),
});

export const reorderCategoriesSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().uuid('Invalid category ID format'),
        displayOrder: z.coerce.number().int(),
      })
    )
    .min(1, 'At least one category is required for reordering'),
});

// Menu Item Schemas
export const createMenuItemSchema = z.object({
  categoryId: z.string().uuid('Invalid category ID'),
  name: z.string().min(1, 'Item name is required').trim(),
  description: z.string().trim().optional(),
  price: z.coerce.number().positive('Price must be greater than 0'),
  displayOrder: z.coerce.number().int().default(0),
  isAvailable: z.boolean().default(true),
  imageUrl: z.string().url('Invalid image URL').optional().or(z.literal('')),
});

export const updateMenuItemSchema = z.object({
  categoryId: z.string().uuid('Invalid category ID').optional(),
  name: z.string().min(1, 'Item name cannot be empty').trim().optional(),
  description: z.string().trim().optional(),
  price: z.coerce.number().positive('Price must be greater than 0').optional(),
  displayOrder: z.coerce.number().int().optional(),
  isAvailable: z.boolean().optional(),
  imageUrl: z.string().url('Invalid image URL').optional().or(z.literal('')),
});

export const toggleAvailabilitySchema = z.object({
  isAvailable: z.boolean().optional(),
});

export const reorderMenuItemsSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().uuid('Invalid menu item ID format'),
        displayOrder: z.coerce.number().int(),
      })
    )
    .min(1, 'At least one item is required for reordering'),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type ReorderCategoriesInput = z.infer<typeof reorderCategoriesSchema>;

export type CreateMenuItemInput = z.infer<typeof createMenuItemSchema>;
export type UpdateMenuItemInput = z.infer<typeof updateMenuItemSchema>;
export type ToggleAvailabilityInput = z.infer<typeof toggleAvailabilitySchema>;
export type ReorderMenuItemsInput = z.infer<typeof reorderMenuItemsSchema>;
