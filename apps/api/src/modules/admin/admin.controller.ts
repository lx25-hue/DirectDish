import { Request, Response } from 'express';
import { ZodError } from 'zod';
import { adminService } from './admin.service';
import {
  createRestaurantSchema,
  createOwnerSchema,
  bulkCreateTablesSchema,
  toggleRestaurantStatusSchema,
} from './admin.schema';

export class AdminController {
  private getActor(req: Request) {
    const ip =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.socket.remoteAddress ||
      req.ip;

    return {
      userId: req.user?.userId || 'unknown-admin',
      name: (req.user as any)?.name || 'Super Admin',
      ip,
    };
  }

  /**
   * POST /admin/restaurants
   * Create a new restaurant tenant
   */
  async createRestaurant(req: Request, res: Response) {
    try {
      const input = createRestaurantSchema.parse(req.body);
      const actor = this.getActor(req);
      const restaurant = await adminService.createRestaurant(input, actor);

      return res.status(201).json({
        status: 'success',
        message: 'Restaurant created successfully',
        data: restaurant,
      });
    } catch (err: unknown) {
      if (err instanceof ZodError) {
        return res.status(400).json({
          status: 'error',
          code: 'VALIDATION_ERROR',
          message: err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(', '),
        });
      }

      const message = err instanceof Error ? err.message : 'Failed to create restaurant';
      return res.status(400).json({
        status: 'error',
        message,
      });
    }
  }

  /**
   * POST /admin/restaurants/:id/owner
   * Create restaurant owner account
   */
  async createOwner(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const input = createOwnerSchema.parse(req.body);
      const actor = this.getActor(req);
      const owner = await adminService.createOwner(id, input, actor);

      return res.status(201).json({
        status: 'success',
        message: 'Restaurant owner account created successfully',
        data: owner,
      });
    } catch (err: unknown) {
      if (err instanceof ZodError) {
        return res.status(400).json({
          status: 'error',
          code: 'VALIDATION_ERROR',
          message: err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(', '),
        });
      }

      const message = err instanceof Error ? err.message : 'Failed to create owner';
      return res.status(400).json({
        status: 'error',
        message,
      });
    }
  }

  /**
   * POST /admin/restaurants/:id/tables/bulk
   * Bulk-create N tables
   */
  async bulkCreateTables(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const input = bulkCreateTablesSchema.parse(req.body);
      const actor = this.getActor(req);
      const result = await adminService.bulkCreateTables(id, input, actor);

      return res.status(201).json({
        status: 'success',
        message: `Successfully created ${result.createdCount} tables`,
        data: result,
      });
    } catch (err: unknown) {
      if (err instanceof ZodError) {
        return res.status(400).json({
          status: 'error',
          code: 'VALIDATION_ERROR',
          message: err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(', '),
        });
      }

      const message = err instanceof Error ? err.message : 'Failed to bulk-create tables';
      return res.status(400).json({
        status: 'error',
        message,
      });
    }
  }

  /**
   * GET /admin/restaurants
   * List all restaurants with activity and order volumes
   */
  async listRestaurants(_req: Request, res: Response) {
    try {
      const restaurants = await adminService.listRestaurants();
      return res.status(200).json({
        status: 'success',
        data: restaurants,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to list restaurants';
      return res.status(500).json({
        status: 'error',
        message,
      });
    }
  }

  /**
   * PATCH /admin/restaurants/:id/toggle-status
   * Toggle restaurant active status
   */
  async toggleRestaurantStatus(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { isActive } = toggleRestaurantStatusSchema.parse(req.body);
      const actor = this.getActor(req);
      const updated = await adminService.toggleRestaurantStatus(id, isActive, actor);

      return res.status(200).json({
        status: 'success',
        message: `Restaurant is now ${isActive ? 'active' : 'disabled'}`,
        data: updated,
      });
    } catch (err: unknown) {
      if (err instanceof ZodError) {
        return res.status(400).json({
          status: 'error',
          code: 'VALIDATION_ERROR',
          message: err.issues.map((i) => i.message).join(', '),
        });
      }

      const message = err instanceof Error ? err.message : 'Failed to update restaurant status';
      return res.status(400).json({
        status: 'error',
        message,
      });
    }
  }

  /**
   * POST /admin/restaurants/:id/reset-owner-password
   * Reset the password for restaurant owner
   */
  async resetOwnerPassword(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { newPassword } = req.body;

      if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
        return res.status(400).json({
          status: 'error',
          code: 'VALIDATION_ERROR',
          message: 'Password must be at least 6 characters long.',
        });
      }

      const actor = this.getActor(req);
      const result = await adminService.resetOwnerPassword(id, newPassword, actor);

      return res.status(200).json({
        status: 'success',
        message: result.message,
        data: result,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to reset owner password';
      return res.status(400).json({
        status: 'error',
        message,
      });
    }
  }

  /**
   * GET /admin/audit-logs
   * List audit logs
   */
  async listAuditLogs(req: Request, res: Response) {
    try {
      const limit = Number(req.query.limit) || 50;
      const logs = await adminService.listAuditLogs(limit);
      return res.status(200).json({
        status: 'success',
        data: logs,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to fetch audit logs';
      return res.status(500).json({
        status: 'error',
        message,
      });
    }
  }
}

export const adminController = new AdminController();
