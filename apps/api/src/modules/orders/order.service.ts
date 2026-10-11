import crypto from 'crypto';
import { OrderStatus, Role } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { restaurantSettingsSchema, RestaurantSettings } from '../restaurant/restaurant.schema';
import { CreateOrderInput } from './order.schema';
import { emitOrderCreated, emitSessionUpdated } from '../../realtime/socket';
import { formatCursor } from '../../realtime/events';
import { calculateOrderPricing } from './pricing';

export class OrderDomainError extends Error {
  constructor(public code: string, message: string, public statusCode = 400) {
    super(message);
    this.name = 'OrderDomainError';
  }
}

export interface ClientOrderResponse {
  orderId: string;
  orderNo: number;
  accessToken: string;
  status: OrderStatus;
  sessionId: string;
}

export class OrderService {
  /**
   * Generates a 24+ character URL-safe base64url random access token.
   */
  static generateAccessToken(): string {
    return crypto.randomBytes(18).toString('base64url'); // 24 chars
  }

  /**
   * Creates a new customer order with abuse protection, price calculation on server,
   * atomic session creation/association, and concurrency-safe daily order numbering.
   */
  static async createOrder(
    input: CreateOrderInput,
    metadata: { ip?: string; userAgent?: string }
  ): Promise<ClientOrderResponse> {
    // 1. Validate Restaurant existence and settings
    const restaurant = await prisma.restaurant.findUnique({
      where: { slug: input.slug },
    });

    if (!restaurant || !restaurant.isActive) {
      throw new OrderDomainError(
        'RESTAURANT_CLOSED',
        'Restaurant is currently unavailable or closed',
        400
      );
    }

    let settings: RestaurantSettings;
    try {
      settings = restaurantSettingsSchema.parse(restaurant.settings);
    } catch {
      settings = {
        acceptingOrders: true,
        autoAccept: false,
        taxPercent: 0,
        showPricesToCustomer: true,
      };
    }

    if (!settings.acceptingOrders) {
      throw new OrderDomainError(
        'RESTAURANT_CLOSED',
        'This restaurant is not accepting orders at this time',
        400
      );
    }

    // 2. Validate Table Token
    const table = await prisma.table.findFirst({
      where: {
        restaurantId: restaurant.id,
        qrToken: input.tableToken,
        isActive: true,
      },
    });

    if (!table) {
      throw new OrderDomainError(
        'INVALID_TABLE',
        'Invalid or deactivated table QR code',
        400
      );
    }

    // 3. Check for duplicate submission via idempotencyKey
    const existingOrder = await prisma.order.findUnique({
      where: {
        restaurantId_idempotencyKey: {
          restaurantId: restaurant.id,
          idempotencyKey: input.idempotencyKey,
        },
      },
    });

    if (existingOrder) {
      return {
        orderId: existingOrder.id,
        orderNo: existingOrder.orderNo,
        accessToken: existingOrder.accessToken,
        status: existingOrder.status,
        sessionId: existingOrder.sessionId,
      };
    }

    // 4. Abuse Protection: Table rate limit (max 15 orders in 10 minutes)
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
    const recentTableOrders = await prisma.order.count({
      where: {
        tableId: table.id,
        createdAt: { gte: tenMinutesAgo },
      },
    });

    if (recentTableOrders >= 15) {
      throw new OrderDomainError(
        'TABLE_RATE_LIMIT_EXCEEDED',
        'Too many orders placed for this table recently. Please wait a moment before ordering again.',
        429
      );
    }

    // Abuse Protection: Reject if table already has 3 orders in status NEW
    const newOrdersForTable = await prisma.order.count({
      where: {
        tableId: table.id,
        status: OrderStatus.NEW,
      },
    });

    if (newOrdersForTable >= 3) {
      throw new OrderDomainError(
        'TOO_MANY_NEW_ORDERS',
        'Please wait for the restaurant to accept your earlier orders',
        400
      );
    }

    // 5. Load Menu Items from DB and verify availability (NEVER trust client prices)
    const itemIds = Array.from(new Set(input.items.map((i) => i.menuItemId)));
    const dbMenuItems = await prisma.menuItem.findMany({
      where: {
        id: { in: itemIds },
        restaurantId: restaurant.id,
      },
    });

    const menuItemMap = new Map(dbMenuItems.map((item) => [item.id, item]));

    for (const inputItem of input.items) {
      const dbItem = menuItemMap.get(inputItem.menuItemId);
      if (!dbItem || !dbItem.isAvailable) {
        throw new OrderDomainError(
          'ITEM_UNAVAILABLE',
          `Item '${dbItem ? dbItem.name : inputItem.menuItemId}' is currently unavailable`,
          400
        );
      }
    }

    // Calculate subtotal, tax, and total in integer paise
    const pricingItems = input.items.map((inputItem) => {
      const dbItem = menuItemMap.get(inputItem.menuItemId)!;
      return {
        price: dbItem.price,
        quantity: inputItem.qty,
      };
    });

    const pricing = calculateOrderPricing(pricingItems, settings.taxPercent || 0);
    const { subtotalPaise, taxPaise, totalPaise } = pricing;

    const orderItemsToCreate = input.items.map((inputItem) => {
      const dbItem = menuItemMap.get(inputItem.menuItemId)!;
      return {
        menuItemId: dbItem.id,
        name: dbItem.name,
        price: dbItem.price,
        quantity: inputItem.qty,
        notes: inputItem.note || null,
      };
    });

    const accessToken = OrderService.generateAccessToken();
    const initialStatus = settings.autoAccept ? OrderStatus.ACCEPTED : OrderStatus.NEW;

    // 6. Execute in ONE transaction
    const txResult = await prisma.$transaction(async (tx) => {
      // Handle the race where two phones create an OPEN session at the same time:
      let session = await tx.tableSession.findFirst({
        where: {
          tableId: table.id,
          status: 'OPEN',
        },
      });

      if (session) {
        // Abuse Protection: check if session has 3 or more rejected orders
        const rejectedOrdersCount = await tx.order.count({
          where: {
            sessionId: session.id,
            status: OrderStatus.REJECTED,
          },
        });

        if (rejectedOrdersCount >= 3) {
          throw new OrderDomainError(
            'TABLE_SUSPENDED',
            'Ordering at this table is temporarily suspended due to repeated rejected orders. Please contact restaurant staff.',
            403
          );
        }

        // Stale Session Auto-Rotation:
        // If all orders in current session are in terminal states (SERVED, REJECTED, CANCELLED)
        // and lastOrderAt was > 45 minutes ago, previous party has departed. Auto-close old session.
        const fortyFiveMinutesAgo = new Date(Date.now() - 45 * 60 * 1000);
        const activeOrdersCount = await tx.order.count({
          where: {
            sessionId: session.id,
            status: { in: [OrderStatus.NEW, OrderStatus.ACCEPTED, OrderStatus.PREPARING, OrderStatus.READY] },
          },
        });

        if (activeOrdersCount === 0 && session.lastOrderAt <= fortyFiveMinutesAgo) {
          await tx.tableSession.update({
            where: { id: session.id },
            data: {
              status: 'CLOSED',
              closedAt: new Date(),
              closedBy: 'AUTO',
            },
          });
          session = null; // Forces creation of a fresh new session below!
        }
      }

      if (!session) {
        try {
          session = await tx.tableSession.create({
            data: {
              restaurantId: restaurant.id,
              tableId: table.id,
              status: 'OPEN',
              openedAt: new Date(),
              lastOrderAt: new Date(),
            },
          });
        } catch (err: unknown) {
          // Unique index one_open_session_per_table violation caught: another phone just opened it
          if (typeof err === 'object' && err !== null && 'code' in err && (err as { code: string }).code === 'P2002') {
            session = await tx.tableSession.findFirstOrThrow({
              where: {
                tableId: table.id,
                status: 'OPEN',
              },
            });
          } else {
            throw err;
          }
        }
      } else {
        // Update session lastOrderAt
        await tx.tableSession.update({
          where: { id: session.id },
          data: { lastOrderAt: new Date() },
        });
      }

      // Generate per-restaurant daily orderNo safely under concurrency
      // Lock the restaurant row so concurrent order insertions serialize
      await tx.$queryRaw`SELECT "id" FROM "restaurants" WHERE "id" = ${restaurant.id} FOR UPDATE`;

      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);

      const maxOrderResult = await tx.$queryRaw<Array<{ nextNo: number | bigint }>>`
        SELECT COALESCE(MAX("orderNo"), 0) + 1 AS "nextNo"
        FROM "orders"
        WHERE "restaurantId" = ${restaurant.id} AND "createdAt" >= ${startOfDay}
      `;

      const dailyOrderNo = Number(maxOrderResult[0]?.nextNo || 1);

      // Create Order
      let newOrder;
      try {
        newOrder = await tx.order.create({
          data: {
            restaurantId: restaurant.id,
            tableId: table.id,
            sessionId: session.id,
            orderNo: dailyOrderNo,
            status: initialStatus,
            accessToken,
            idempotencyKey: input.idempotencyKey,
            subtotal: subtotalPaise,
            tax: taxPaise,
            total: totalPaise,
            notes: input.customerNote || null,
            customerNote: input.customerNote || null,
            customerIp: metadata.ip || null,
            userAgent: metadata.userAgent || null,
          },
        });
      } catch (err: unknown) {
        // If idempotent retry clashed concurrently
        if (typeof err === 'object' && err !== null && 'code' in err && (err as { code: string }).code === 'P2002') {
          const concurrentExisting = await tx.order.findUniqueOrThrow({
            where: {
              restaurantId_idempotencyKey: {
                restaurantId: restaurant.id,
                idempotencyKey: input.idempotencyKey,
              },
            },
          });
          return {
            orderId: concurrentExisting.id,
            orderNo: concurrentExisting.orderNo,
            accessToken: concurrentExisting.accessToken,
            status: concurrentExisting.status,
            sessionId: concurrentExisting.sessionId,
          };
        }
        throw err;
      }

      // Create OrderItems
      for (const item of orderItemsToCreate) {
        await tx.orderItem.create({
          data: {
            orderId: newOrder.id,
            menuItemId: item.menuItemId,
            name: item.name,
            price: item.price,
            quantity: item.quantity,
            notes: item.notes,
          },
        });
      }

      // Record OrderStatusLog
      await tx.orderStatusLog.create({
        data: {
          orderId: newOrder.id,
          fromStatus: null,
          toStatus: initialStatus,
          changedBy: 'CUSTOMER',
          reason: settings.autoAccept
            ? 'Order auto-accepted by restaurant settings'
            : 'Customer placed order',
        },
      });

      return {
        orderId: newOrder.id,
        orderNo: newOrder.orderNo,
        accessToken: newOrder.accessToken,
        status: newOrder.status,
        sessionId: session.id,
      };
    });

    // Realtime: Emit order.created immediately to staff and customer rooms
    emitOrderCreated(restaurant.id, txResult.sessionId, {
      id: txResult.orderId,
      orderNo: txResult.orderNo,
      status: txResult.status,
      tableId: table.id,
      table: { tableNumber: table.tableNumber },
      items: orderItemsToCreate,
      subtotal: subtotalPaise,
      tax: taxPaise,
      total: totalPaise,
      customerNote: input.customerNote || null,
      notes: input.customerNote || null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Realtime: Emit session.updated to staff
    emitSessionUpdated(restaurant.id, {
      id: txResult.sessionId,
      tableId: table.id,
      table: { tableNumber: table.tableNumber },
      status: 'OPEN',
      openedAt: new Date(),
      lastOrderAt: new Date(),
    });

    return txResult;
  }

  /**
   * Fetches an order for public customer viewing using its accessToken.
   */
  static async getPublicOrder(orderId: string, accessToken: string) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          select: {
            name: true,
            price: true,
            quantity: true,
            notes: true,
          },
        },
        table: {
          select: {
            tableNumber: true,
          },
        },
      },
    });

    if (!order || order.accessToken !== accessToken) {
      throw new OrderDomainError('ORDER_NOT_FOUND', 'Order not found or invalid token', 404);
    }

    return {
      id: order.id,
      orderNo: order.orderNo,
      status: order.status,
      tableNumber: order.table.tableNumber,
      createdAt: order.createdAt,
      subtotal: order.subtotal,
      tax: order.tax,
      total: order.total,
      customerNote: order.customerNote,
      rejectReason: order.rejectReason,
      items: order.items,
    };
  }

  /**
   * Returns all orders for the current OPEN session of a table, stripped of internal fields.
   */
  static async getPublicTableOrders(slug: string, tableToken: string) {
    const restaurant = await prisma.restaurant.findUnique({
      where: { slug },
      select: { id: true, name: true, isActive: true },
    });

    if (!restaurant || !restaurant.isActive) {
      throw new OrderDomainError('RESTAURANT_CLOSED', 'Restaurant not found or inactive', 404);
    }

    const table = await prisma.table.findFirst({
      where: {
        restaurantId: restaurant.id,
        qrToken: tableToken,
        isActive: true,
      },
      select: { id: true, tableNumber: true },
    });

    if (!table) {
      throw new OrderDomainError('INVALID_TABLE', 'Invalid or inactive table token', 404);
    }

    const openSession = await prisma.tableSession.findFirst({
      where: {
        tableId: table.id,
        status: 'OPEN',
      },
      include: {
        orders: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            orderNo: true,
            status: true,
            createdAt: true,
            updatedAt: true,
            subtotal: true,
            tax: true,
            total: true,
            customerNote: true,
            items: {
              select: {
                name: true,
                price: true,
                quantity: true,
                notes: true,
              },
            },
          },
        },
      },
    });

    if (!openSession) {
      return {
        restaurantName: restaurant.name,
        tableNumber: table.tableNumber,
        session: null,
        orders: [],
        nextCursor: null,
      };
    }

    const latestOrder = openSession.orders.length > 0 ? openSession.orders[0] : null;
    const nextCursor = latestOrder
      ? formatCursor(latestOrder.updatedAt || latestOrder.createdAt, latestOrder.id)
      : null;

    return {
      restaurantName: restaurant.name,
      tableNumber: table.tableNumber,
      session: {
        id: openSession.id,
        openedAt: openSession.openedAt,
        lastOrderAt: openSession.lastOrderAt,
      },
      orders: openSession.orders,
      nextCursor,
    };
  }

  /**
   * Staff: Returns live tables view with their current open session, active orders, and running estimated total.
   */
  static async getLiveTables(restaurantId: string) {
    const tables = await prisma.table.findMany({
      where: {
        restaurantId,
        isActive: true,
      },
      orderBy: { tableNumber: 'asc' },
      include: {
        sessions: {
          where: { status: 'OPEN' },
          include: {
            orders: {
              orderBy: { createdAt: 'desc' },
              include: {
                items: true,
              },
            },
          },
        },
      },
    });

    return tables.map((t) => {
      const openSession = (t.sessions && t.sessions[0]) || null;
      let runningTotalPaise = 0;
      let activeOrders: any[] = [];

      if (openSession) {
        const sessionOrders = openSession.orders || [];
        // Active orders: not SERVED, REJECTED, or CANCELLED
        activeOrders = sessionOrders.filter(
          (o) =>
            o.status !== OrderStatus.SERVED &&
            o.status !== OrderStatus.REJECTED &&
            o.status !== OrderStatus.CANCELLED
        );

        // Running estimated total: sum of orders that are not REJECTED or CANCELLED
        runningTotalPaise = sessionOrders
          .filter(
            (o) =>
              o.status !== OrderStatus.REJECTED && o.status !== OrderStatus.CANCELLED
          )
          .reduce((sum, o) => sum + o.total, 0);
      }

      return {
        id: t.id,
        tableNumber: t.tableNumber,
        capacity: t.capacity,
        qrToken: t.qrToken,
        hasOpenSession: !!openSession,
        session: openSession
          ? {
              id: openSession.id,
              openedAt: openSession.openedAt,
              lastOrderAt: openSession.lastOrderAt,
            }
          : null,
        activeOrdersCount: activeOrders.length,
        totalOrdersCount: openSession ? openSession.orders.length : 0,
        runningTotalPaise,
        runningTotalRupees: (runningTotalPaise / 100).toFixed(2),
        activeOrders,
      };
    });
  }
}
