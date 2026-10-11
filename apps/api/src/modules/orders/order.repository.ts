import crypto from 'crypto';
import { BaseTenantRepository } from '../tenant/tenant.prisma';
import { OrderStatus, OrderCancelledBy } from '@prisma/client';
import { prisma } from '../../config/prisma';

export class OrderRepository extends BaseTenantRepository {
  /**
   * Generates a secure URL-safe random string for order customer access token
   */
  static generateOrderAccessToken(): string {
    return crypto.randomBytes(18).toString('base64url'); // 24+ chars URL-safe
  }

  /**
   * Retrieves all orders strictly for this authenticated tenant
   */
  async getTenantOrders(status?: OrderStatus) {
    return this.db.order.findMany({
      where: status ? { status } : undefined,
      include: {
        table: { select: { tableNumber: true } },
        session: { select: { id: true, status: true } },
        items: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Finds an order by ID strictly belonging to this tenant
   */
  async getOrderById(orderId: string) {
    return this.db.order.findFirst({
      where: { id: orderId },
      include: {
        table: { select: { tableNumber: true } },
        session: { select: { id: true, status: true } },
        items: true,
        statusLogs: { orderBy: { createdAt: 'asc' } },
      },
    });
  }

  /**
   * Creates an order strictly for this tenant with operational estimated amounts in paise
   */
  async createOrder(data: {
    tableId: string;
    sessionId: string;
    subtotal: number; // in integer paise (operational estimate)
    tax?: number;      // in integer paise (operational estimate)
    total: number;    // in integer paise (operational estimate)
    notes?: string;
    idempotencyKey?: string;
    accessToken?: string;
    status?: OrderStatus;
    items?: Array<{
      menuItemId: string;
      name: string;
      price: number; // in integer paise
      quantity: number;
      notes?: string;
    }>;
  }) {
    const accessToken = data.accessToken || OrderRepository.generateOrderAccessToken();
    const initialStatus = data.status || OrderStatus.NEW;

    return this.db.order.create({
      data: {
        restaurantId: this.restaurantId,
        tableId: data.tableId,
        sessionId: data.sessionId,
        status: initialStatus,
        accessToken,
        idempotencyKey: data.idempotencyKey,
        subtotal: data.subtotal,
        tax: data.tax || 0,
        total: data.total,
        notes: data.notes,
        ...(data.items && data.items.length > 0
          ? {
              items: {
                create: data.items.map((item) => ({
                  menuItemId: item.menuItemId,
                  name: item.name,
                  price: item.price,
                  quantity: item.quantity,
                  notes: item.notes,
                })),
              },
            }
          : {}),
        statusLogs: {
          create: {
            fromStatus: null,
            toStatus: initialStatus,
            changedBy: 'SYSTEM',
            reason: 'Order placed',
          },
        },
      },
      include: {
        items: true,
        statusLogs: true,
      },
    });
  }

  /**
   * Updates order status and logs the transition
   */
  async updateStatus(
    orderId: string,
    toStatus: OrderStatus,
    options?: {
      changedBy?: string;
      reason?: string;
      cancelledBy?: OrderCancelledBy;
    }
  ) {
    const existing = await this.getOrderById(orderId);
    if (!existing) {
      throw new Error(`Order ${orderId} not found in this restaurant.`);
    }

    const [updatedOrder] = await prisma.$transaction([
      this.db.order.update({
        where: { id: orderId },
        data: {
          status: toStatus,
          rejectReason: toStatus === OrderStatus.REJECTED ? options?.reason : undefined,
          cancelledBy: toStatus === OrderStatus.CANCELLED ? options?.cancelledBy : undefined,
        },
      }),
      prisma.orderStatusLog.create({
        data: {
          orderId,
          fromStatus: existing.status,
          toStatus,
          changedBy: options?.changedBy,
          reason: options?.reason,
        },
      }),
    ]);

    return updatedOrder;
  }
}
