import { Router, Request, Response } from 'express';
import { requireAuth, requireRole } from '../../middleware/auth';
import { prisma } from '../../config/prisma';
import { OrderStatus, Role } from '@prisma/client';
import { patchOrderStatusSchema } from './order.schema';
import {
  transition,
  IllegalTransitionError,
  UnauthorizedTransitionError,
  InvalidReasonError,
  OrderNotFoundError,
} from './stateMachine';
import { ZodError } from 'zod';
import { parseCursor, formatCursor } from '../../realtime/events';

export const ordersRouter = Router();

// Protect all order endpoints with requireAuth
ordersRouter.use(requireAuth);

/**
 * GET /orders?status=&date=today
 * Scoped by restaurantId from JWT token
 */
ordersRouter.get('/', async (req: Request, res: Response) => {
  try {
    const restaurantId = req.user!.restaurantId;
    const { status, date } = req.query;

    const where: any = {
      restaurantId,
    };

    if (status && typeof status === 'string' && Object.values(OrderStatus).includes(status as OrderStatus)) {
      where.status = status as OrderStatus;
    }

    if (date === 'today') {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      where.createdAt = {
        gte: startOfDay,
      };
    } else if (date && typeof date === 'string') {
      const parsedDate = new Date(date);
      if (!isNaN(parsedDate.getTime())) {
        const startOfDay = new Date(parsedDate);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(parsedDate);
        endOfDay.setHours(23, 59, 59, 999);
        where.createdAt = {
          gte: startOfDay,
          lte: endOfDay,
        };
      }
    }

    const orders = await prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        table: {
          select: {
            id: true,
            tableNumber: true,
          },
        },
        items: true,
        statusLogs: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    return res.status(200).json({
      status: 'success',
      data: orders,
    });
  } catch (err) {
    console.error('Error fetching orders:', err);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to fetch orders',
    });
  }
});

/**
 * GET /orders/since?cursor=...
 * Staff polling fallback to catch up after disconnects.
 * Cursor format: ${updatedAt.toISOString()}_${id}
 */
ordersRouter.get('/since', async (req: Request, res: Response) => {
  try {
    const restaurantId = req.user!.restaurantId;
    const rawCursor = req.query.cursor as string | undefined;
    const cursorObj = parseCursor(rawCursor);

    let whereClause: any = { restaurantId };

    if (cursorObj) {
      whereClause = {
        restaurantId,
        OR: [
          { updatedAt: { gt: cursorObj.updatedAt } },
          {
            updatedAt: cursorObj.updatedAt,
            id: { gt: cursorObj.id },
          },
        ],
      };
    }

    const orders = await prisma.order.findMany({
      where: whereClause,
      orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }],
      take: 100,
      include: {
        table: {
          select: {
            id: true,
            tableNumber: true,
          },
        },
        items: true,
        statusLogs: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    const nextCursor =
      orders.length > 0
        ? formatCursor(orders[orders.length - 1].updatedAt, orders[orders.length - 1].id)
        : rawCursor || null;

    return res.status(200).json({
      status: 'success',
      data: orders,
      nextCursor,
    });
  } catch (err) {
    console.error('Error fetching orders since cursor:', err);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to fetch orders since cursor',
    });
  }
});

/**
 * GET /orders/:id
 */
ordersRouter.get('/:id', async (req: Request, res: Response) => {
  try {
    const restaurantId = req.user!.restaurantId;
    const { id } = req.params;

    const order = await prisma.order.findFirst({
      where: {
        id,
        restaurantId,
      },
      include: {
        table: {
          select: {
            id: true,
            tableNumber: true,
          },
        },
        items: true,
        session: true,
        statusLogs: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!order) {
      return res.status(404).json({
        status: 'error',
        message: 'Order not found in this restaurant',
      });
    }

    return res.status(200).json({
      status: 'success',
      data: order,
    });
  } catch (err) {
    return res.status(500).json({
      status: 'error',
      message: 'Failed to fetch order details',
    });
  }
});

/**
 * PATCH /orders/:id/status
 * Transitions order status through the stateMachine with row locking and audit logging
 */
ordersRouter.patch('/:id/status', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status, reason } = patchOrderStatusSchema.parse(req.body);

    const updatedOrder = await transition(
      id,
      status,
      {
        type: 'STAFF',
        userId: req.user!.userId,
        role: req.user!.role,
        restaurantId: req.user!.restaurantId,
      },
      { reason }
    );

    return res.status(200).json({
      status: 'success',
      message: `Order transitioned to ${status}`,
      data: updatedOrder,
    });
  } catch (err: unknown) {
    if (err instanceof ZodError) {
      return res.status(400).json({
        status: 'error',
        code: 'VALIDATION_ERROR',
        message: err.issues.map((i) => i.message).join(', '),
      });
    }

    if (err instanceof OrderNotFoundError) {
      return res.status(404).json({
        status: 'error',
        code: 'NOT_FOUND',
        message: err.message,
      });
    }

    if (err instanceof UnauthorizedTransitionError) {
      return res.status(403).json({
        status: 'error',
        code: 'FORBIDDEN',
        message: err.message,
      });
    }

    if (err instanceof IllegalTransitionError) {
      return res.status(400).json({
        status: 'error',
        code: 'ILLEGAL_TRANSITION',
        message: err.message,
      });
    }

    if (err instanceof InvalidReasonError) {
      return res.status(400).json({
        status: 'error',
        code: 'INVALID_REASON',
        message: err.message,
      });
    }

    console.error('Error updating order status:', err);
    return res.status(500).json({
      status: 'error',
      code: 'INTERNAL_ERROR',
      message: 'Failed to update order status',
    });
  }
});

/**
 * POST /orders/:id/cancel
 * Protected by requireRole: only MANAGER or ADMIN can cancel orders
 */
ordersRouter.post(
  '/:id/cancel',
  requireRole(Role.MANAGER, Role.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const updatedOrder = await transition(
        req.params.id,
        OrderStatus.CANCELLED,
        {
          type: 'STAFF',
          userId: req.user!.userId,
          role: req.user!.role,
          restaurantId: req.user!.restaurantId,
        },
        { reason: req.body?.reason || 'Cancelled by manager/admin' }
      );

      return res.status(200).json({
        status: 'success',
        message: `Order ${req.params.id} cancelled by ${req.user!.role}`,
        data: updatedOrder,
      });
    } catch (err: unknown) {
      if (err instanceof OrderNotFoundError) {
        return res.status(404).json({ status: 'error', message: err.message });
      }
      return res.status(400).json({
        status: 'error',
        message: err instanceof Error ? err.message : 'Failed to cancel order',
      });
    }
  }
);
