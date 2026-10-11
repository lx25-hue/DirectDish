import { Request, Response } from 'express';
import { publicService } from './public.service';
import { publicMenuParamsSchema, publicMenuQuerySchema } from './public.schema';
import {
  createOrderSchema,
  cancelOrderCustomerSchema,
} from '../orders/order.schema';
import { OrderService, OrderDomainError } from '../orders/order.service';
import {
  transition,
  IllegalTransitionError,
  UnauthorizedTransitionError,
  InvalidReasonError,
  OrderNotFoundError,
} from '../orders/stateMachine';
import { OrderStatus } from '@prisma/client';
import { ZodError } from 'zod';
import { prisma } from '../../config/prisma';
import {
  parseCursor,
  formatCursor,
  sanitizeOrderForCustomer,
} from '../../realtime/events';

export class PublicController {
  /**
   * GET /public/restaurants/:slug/menu?token=...
   * Verifies table QR token and returns public menu
   */
  async getMenu(req: Request, res: Response) {
    try {
      const { slug } = publicMenuParamsSchema.parse(req.params);
      const { token } = publicMenuQuerySchema.parse(req.query);

      const menuData = await publicService.getPublicMenu(slug, token);

      return res.status(200).json({
        status: 'success',
        data: menuData,
      });
    } catch (err: unknown) {
      if (err instanceof ZodError) {
        return res.status(400).json({
          status: 'error',
          code: 'VALIDATION_ERROR',
          message: err.issues.map((i) => i.message).join(', '),
        });
      }

      const message = err instanceof Error ? err.message : 'Invalid request';
      const statusCode =
        message.includes('Invalid, inactive') || message.includes('not found')
          ? 404
          : 400;

      return res.status(statusCode).json({
        status: 'error',
        statusCode,
        message,
      });
    }
  }

  /**
   * POST /public/orders
   * Public endpoint for customers placing orders from their table
   */
  async createOrder(req: Request, res: Response) {
    try {
      const input = createOrderSchema.parse(req.body);
      const ip =
        (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
        req.socket.remoteAddress ||
        req.ip;
      const userAgent = req.headers['user-agent'] || undefined;

      const orderResult = await OrderService.createOrder(input, { ip, userAgent });

      return res.status(201).json({
        orderId: orderResult.orderId,
        orderNo: orderResult.orderNo,
        accessToken: orderResult.accessToken,
        status: orderResult.status,
        sessionId: orderResult.sessionId,
      });
    } catch (err: unknown) {
      if (err instanceof ZodError) {
        return res.status(400).json({
          status: 'error',
          code: 'VALIDATION_ERROR',
          message: err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
        });
      }

      if (err instanceof OrderDomainError) {
        return res.status(err.statusCode).json({
          status: 'error',
          code: err.code,
          message: err.message,
        });
      }

      console.error('Unhandled error in createOrder:', err);
      return res.status(500).json({
        status: 'error',
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred while placing your order',
      });
    }
  }

  /**
   * GET /public/orders/:id?t=accessToken
   * Customer order tracking endpoint
   */
  async getOrder(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const accessToken = (req.query.t as string) || (req.query.accessToken as string);

      if (!accessToken) {
        return res.status(401).json({
          status: 'error',
          code: 'UNAUTHORIZED',
          message: 'Order access token is required (provide ?t=accessToken)',
        });
      }

      const orderData = await OrderService.getPublicOrder(id, accessToken);

      return res.status(200).json({
        status: 'success',
        data: orderData,
      });
    } catch (err: unknown) {
      if (err instanceof OrderDomainError) {
        return res.status(err.statusCode).json({
          status: 'error',
          code: err.code,
          message: err.message,
        });
      }

      return res.status(500).json({
        status: 'error',
        code: 'INTERNAL_ERROR',
        message: 'Failed to retrieve order',
      });
    }
  }

  /**
   * GET /public/table-orders?slug=&token=
   * Returns current open session's orders for the table
   */
  async getTableOrders(req: Request, res: Response) {
    try {
      const slug = (req.query.slug as string)?.trim();
      const token = (req.query.token as string)?.trim();

      if (!slug || !token) {
        return res.status(400).json({
          status: 'error',
          code: 'MISSING_PARAMS',
          message: 'Both slug and token query parameters are required',
        });
      }

      const data = await OrderService.getPublicTableOrders(slug, token);

      return res.status(200).json({
        status: 'success',
        data,
      });
    } catch (err: unknown) {
      if (err instanceof OrderDomainError) {
        return res.status(err.statusCode).json({
          status: 'error',
          code: err.code,
          message: err.message,
        });
      }

      return res.status(500).json({
        status: 'error',
        code: 'INTERNAL_ERROR',
        message: 'Failed to retrieve table orders',
      });
    }
  }

  /**
   * GET /public/table-orders/since?slug=...&token=...&cursor=...
   * Customer polling fallback to catch up on session orders after disconnect.
   */
  async getTableOrdersSince(req: Request, res: Response) {
    try {
      const slug = (req.query.slug as string)?.trim();
      const token = (req.query.token as string)?.trim();
      const rawCursor = req.query.cursor as string | undefined;

      if (!slug || !token) {
        return res.status(400).json({
          status: 'error',
          code: 'MISSING_PARAMS',
          message: 'Both slug and token query parameters are required',
        });
      }

      const restaurant = await prisma.restaurant.findUnique({
        where: { slug },
        select: { id: true, name: true, isActive: true },
      });

      if (!restaurant || !restaurant.isActive) {
        return res.status(404).json({
          status: 'error',
          code: 'RESTAURANT_CLOSED',
          message: 'Restaurant not found or inactive',
        });
      }

      const table = await prisma.table.findFirst({
        where: {
          restaurantId: restaurant.id,
          qrToken: token,
          isActive: true,
        },
        select: { id: true, tableNumber: true },
      });

      if (!table) {
        return res.status(404).json({
          status: 'error',
          code: 'INVALID_TABLE',
          message: 'Invalid or inactive table token',
        });
      }

      const openSession = await prisma.tableSession.findFirst({
        where: {
          tableId: table.id,
          status: 'OPEN',
        },
      });

      if (!openSession) {
        return res.status(200).json({
          status: 'success',
          data: {
            restaurantName: restaurant.name,
            tableNumber: table.tableNumber,
            session: null,
            orders: [],
            nextCursor: null,
          },
        });
      }

      const cursorObj = parseCursor(rawCursor);
      let whereClause: any = { sessionId: openSession.id };

      if (cursorObj) {
        whereClause = {
          sessionId: openSession.id,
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
          items: {
            select: {
              name: true,
              price: true,
              quantity: true,
              notes: true,
            },
          },
        },
      });

      const sanitizedOrders = orders.map((o) => sanitizeOrderForCustomer(o));
      const nextCursor =
        orders.length > 0
          ? formatCursor(orders[orders.length - 1].updatedAt, orders[orders.length - 1].id)
          : rawCursor || null;

      return res.status(200).json({
        status: 'success',
        data: {
          restaurantName: restaurant.name,
          tableNumber: table.tableNumber,
          session: {
            id: openSession.id,
            openedAt: openSession.openedAt,
            lastOrderAt: openSession.lastOrderAt,
          },
          orders: sanitizedOrders,
          nextCursor,
        },
      });
    } catch (err: unknown) {
      console.error('Error fetching table orders since cursor:', err);
      return res.status(500).json({
        status: 'error',
        code: 'INTERNAL_ERROR',
        message: 'Failed to retrieve table orders since cursor',
      });
    }
  }

  /**
   * POST /public/orders/:id/cancel
   * Allows customer to cancel their order while in NEW status using accessToken
   */
  async cancelOrder(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { accessToken, reason } = cancelOrderCustomerSchema.parse(req.body);

      const updated = await transition(
        id,
        OrderStatus.CANCELLED,
        {
          type: 'CUSTOMER',
          accessToken,
        },
        { reason }
      );

      return res.status(200).json({
        status: 'success',
        message: 'Order cancelled successfully',
        data: {
          orderId: updated.id,
          status: updated.status,
          cancelledBy: updated.cancelledBy,
        },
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

      return res.status(500).json({
        status: 'error',
        code: 'INTERNAL_ERROR',
        message: 'Failed to cancel order',
      });
    }
  }
}

export const publicController = new PublicController();
