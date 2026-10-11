import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { Role } from '@prisma/client';
import { requireAuth, requireRole } from '../../middleware/auth';
import { prisma } from '../../config/prisma';

export const staffRouter = Router();

// Staff management is accessible to authenticated owners and managers
staffRouter.use(requireAuth);

/**
 * GET /staff
 * List all staff members for the authenticated restaurant
 */
staffRouter.get('/', async (req: Request, res: Response) => {
  try {
    const restaurantId = req.user!.restaurantId;

    const users = await prisma.user.findMany({
      where: { restaurantId },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        name: true,
        phone: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    return res.status(200).json({
      status: 'success',
      data: users,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch staff members';
    return res.status(500).json({
      status: 'error',
      message,
    });
  }
});

/**
 * POST /staff
 * Create a new staff member for the restaurant (WAITER, KITCHEN, MANAGER, ADMIN)
 */
staffRouter.post(
  '/',
  requireRole(Role.ADMIN, Role.MANAGER, Role.SUPER_ADMIN),
  async (req: Request, res: Response) => {
    try {
      const restaurantId = req.user!.restaurantId;
      const { name, phone, role, password } = req.body;

      if (!name || !phone) {
        return res.status(400).json({
          status: 'error',
          message: 'Staff name and phone number are required.',
        });
      }

      const cleanPhone = String(phone).trim().replace(/^\+91/, '').replace(/\D/g, '');
      if (cleanPhone.length < 8) {
        return res.status(400).json({
          status: 'error',
          message: 'Phone number must be at least 8 digits.',
        });
      }

      const existing = await prisma.user.findFirst({
        where: {
          restaurantId,
          phone: cleanPhone,
        },
      });

      if (existing) {
        return res.status(400).json({
          status: 'error',
          message: `A staff member with phone '${cleanPhone}' already exists for this restaurant.`,
        });
      }

      // Map frontend role to Prisma Role
      let assignedRole: Role = Role.WAITER;
      if (role === 'OWNER' || role === 'ADMIN') assignedRole = Role.ADMIN;
      else if (role === 'MANAGER') assignedRole = Role.MANAGER;
      else if (role === 'KITCHEN') assignedRole = Role.KITCHEN;
      else if (role === 'WAITER') assignedRole = Role.WAITER;

      const rawPassword = password || '000000';
      const passwordHash = await bcrypt.hash(rawPassword, 10);

      const newUser = await prisma.user.create({
        data: {
          restaurantId,
          name: String(name).trim(),
          phone: cleanPhone,
          passwordHash,
          role: assignedRole,
          isActive: true,
        },
        select: {
          id: true,
          name: true,
          phone: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
      });

      return res.status(201).json({
        status: 'success',
        message: 'Staff member created successfully.',
        data: newUser,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create staff member';
      return res.status(500).json({
        status: 'error',
        message,
      });
    }
  }
);

/**
 * PATCH /staff/:id/status
 * Toggle staff active status
 */
staffRouter.patch(
  '/:id/status',
  requireRole(Role.ADMIN, Role.MANAGER, Role.SUPER_ADMIN),
  async (req: Request, res: Response) => {
    try {
      const restaurantId = req.user!.restaurantId;
      const { id } = req.params;

      const user = await prisma.user.findFirst({
        where: { id, restaurantId },
      });

      if (!user) {
        return res.status(404).json({
          status: 'error',
          message: 'Staff member not found.',
        });
      }

      const updated = await prisma.user.update({
        where: { id },
        data: { isActive: !user.isActive },
        select: {
          id: true,
          name: true,
          phone: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
      });

      return res.status(200).json({
        status: 'success',
        message: `Staff member ${updated.name} is now ${updated.isActive ? 'active' : 'inactive'}.`,
        data: updated,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to toggle staff status';
      return res.status(500).json({
        status: 'error',
        message,
      });
    }
  }
);

/**
 * DELETE /staff/:id
 * Delete staff member
 */
staffRouter.delete(
  '/:id',
  requireRole(Role.ADMIN, Role.SUPER_ADMIN),
  async (req: Request, res: Response) => {
    try {
      const restaurantId = req.user!.restaurantId;
      const { id } = req.params;

      const user = await prisma.user.findFirst({
        where: { id, restaurantId },
      });

      if (!user) {
        return res.status(404).json({
          status: 'error',
          message: 'Staff member not found.',
        });
      }

      await prisma.user.delete({
        where: { id },
      });

      return res.status(200).json({
        status: 'success',
        message: 'Staff member deleted successfully.',
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to delete staff member';
      return res.status(500).json({
        status: 'error',
        message,
      });
    }
  }
);
