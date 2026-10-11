import { Request, Response } from 'express';
import { menuService } from './menu.service';
import {
  createCategorySchema,
  updateCategorySchema,
  reorderCategoriesSchema,
  createMenuItemSchema,
  updateMenuItemSchema,
  toggleAvailabilitySchema,
  reorderMenuItemsSchema,
} from './menu.schema';

export class MenuController {
  // ==========================================
  // Category Endpoints
  // ==========================================

  async createCategory(req: Request, res: Response) {
    try {
      const input = createCategorySchema.parse(req.body);
      const category = await menuService.createCategory(req.user!.restaurantId, input);
      return res.status(201).json({
        status: 'success',
        message: 'Category created successfully',
        data: category,
      });
    } catch (err: unknown) {
      return res.status(400).json({
        status: 'error',
        message: err instanceof Error ? err.message : 'Failed to create category',
      });
    }
  }

  async listCategories(req: Request, res: Response) {
    try {
      const categories = await menuService.listCategories(req.user!.restaurantId);
      return res.status(200).json({
        status: 'success',
        data: categories,
      });
    } catch (err: unknown) {
      return res.status(500).json({
        status: 'error',
        message: err instanceof Error ? err.message : 'Failed to list categories',
      });
    }
  }

  async getCategory(req: Request, res: Response) {
    try {
      const category = await menuService.getCategoryById(
        req.user!.restaurantId,
        req.params.id
      );
      return res.status(200).json({
        status: 'success',
        data: category,
      });
    } catch (err: unknown) {
      return res.status(404).json({
        status: 'error',
        message: err instanceof Error ? err.message : 'Category not found',
      });
    }
  }

  async updateCategory(req: Request, res: Response) {
    try {
      const input = updateCategorySchema.parse(req.body);
      const category = await menuService.updateCategory(
        req.user!.restaurantId,
        req.params.id,
        input
      );
      return res.status(200).json({
        status: 'success',
        message: 'Category updated successfully',
        data: category,
      });
    } catch (err: unknown) {
      return res.status(400).json({
        status: 'error',
        message: err instanceof Error ? err.message : 'Failed to update category',
      });
    }
  }

  async deleteCategory(req: Request, res: Response) {
    try {
      await menuService.deleteCategory(req.user!.restaurantId, req.params.id);
      return res.status(200).json({
        status: 'success',
        message: 'Category deleted successfully',
      });
    } catch (err: unknown) {
      return res.status(400).json({
        status: 'error',
        message: err instanceof Error ? err.message : 'Failed to delete category',
      });
    }
  }

  async reorderCategories(req: Request, res: Response) {
    try {
      const input = reorderCategoriesSchema.parse(req.body);
      await menuService.reorderCategories(req.user!.restaurantId, input.items);
      return res.status(200).json({
        status: 'success',
        message: 'Categories reordered successfully',
      });
    } catch (err: unknown) {
      return res.status(400).json({
        status: 'error',
        message: err instanceof Error ? err.message : 'Failed to reorder categories',
      });
    }
  }

  // ==========================================
  // Menu Item Endpoints
  // ==========================================

  async createMenuItem(req: Request, res: Response) {
    try {
      const input = createMenuItemSchema.parse(req.body);
      const item = await menuService.createMenuItem(req.user!.restaurantId, input);
      return res.status(201).json({
        status: 'success',
        message: 'Menu item created successfully',
        data: item,
      });
    } catch (err: unknown) {
      return res.status(400).json({
        status: 'error',
        message: err instanceof Error ? err.message : 'Failed to create menu item',
      });
    }
  }

  async listMenuItems(req: Request, res: Response) {
    try {
      const categoryId = req.query.categoryId as string | undefined;
      const items = await menuService.listMenuItems(req.user!.restaurantId, categoryId);
      return res.status(200).json({
        status: 'success',
        data: items,
      });
    } catch (err: unknown) {
      return res.status(500).json({
        status: 'error',
        message: err instanceof Error ? err.message : 'Failed to list menu items',
      });
    }
  }

  async getMenuItem(req: Request, res: Response) {
    try {
      const item = await menuService.getMenuItemById(
        req.user!.restaurantId,
        req.params.id
      );
      return res.status(200).json({
        status: 'success',
        data: item,
      });
    } catch (err: unknown) {
      return res.status(404).json({
        status: 'error',
        message: err instanceof Error ? err.message : 'Menu item not found',
      });
    }
  }

  async updateMenuItem(req: Request, res: Response) {
    try {
      const input = updateMenuItemSchema.parse(req.body);
      const item = await menuService.updateMenuItem(
        req.user!.restaurantId,
        req.params.id,
        input
      );
      return res.status(200).json({
        status: 'success',
        message: 'Menu item updated successfully',
        data: item,
      });
    } catch (err: unknown) {
      return res.status(400).json({
        status: 'error',
        message: err instanceof Error ? err.message : 'Failed to update menu item',
      });
    }
  }

  async deleteMenuItem(req: Request, res: Response) {
    try {
      await menuService.deleteMenuItem(req.user!.restaurantId, req.params.id);
      return res.status(200).json({
        status: 'success',
        message: 'Menu item deleted successfully',
      });
    } catch (err: unknown) {
      return res.status(400).json({
        status: 'error',
        message: err instanceof Error ? err.message : 'Failed to delete menu item',
      });
    }
  }

  async toggleAvailability(req: Request, res: Response) {
    try {
      const input = toggleAvailabilitySchema.parse(req.body || {});
      const item = await menuService.toggleItemAvailability(
        req.user!.restaurantId,
        req.params.id,
        input.isAvailable
      );
      return res.status(200).json({
        status: 'success',
        message: `Item availability set to ${item.isAvailable}`,
        data: item,
      });
    } catch (err: unknown) {
      return res.status(400).json({
        status: 'error',
        message: err instanceof Error ? err.message : 'Failed to toggle availability',
      });
    }
  }

  async reorderMenuItems(req: Request, res: Response) {
    try {
      const input = reorderMenuItemsSchema.parse(req.body);
      await menuService.reorderMenuItems(req.user!.restaurantId, input.items);
      return res.status(200).json({
        status: 'success',
        message: 'Menu items reordered successfully',
      });
    } catch (err: unknown) {
      return res.status(400).json({
        status: 'error',
        message: err instanceof Error ? err.message : 'Failed to reorder menu items',
      });
    }
  }
}

export const menuController = new MenuController();
