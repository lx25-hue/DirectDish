import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';
import { env } from '../config/env';
import { verifyAccessToken, AuthUserPayload } from '../utils/tokens';
import { prisma } from '../config/prisma';
import { logger } from '../utils/logger';
import {
  sanitizeOrderForCustomer,
  StaffOrderPayload,
  SessionUpdatedPayload,
} from './events';

let io: SocketIOServer | null = null;
let redisPubClient: ReturnType<typeof createClient> | null = null;
let redisSubClient: ReturnType<typeof createClient> | null = null;

export interface StaffSocketData {
  user: AuthUserPayload;
}

/**
 * Initializes Socket.IO with Redis Adapter, Staff authentication, and Customer namespace.
 */
export async function initSocketIO(server: HttpServer): Promise<SocketIOServer> {
  io = new SocketIOServer(server, {
    cors: {
      origin: env.CORS_ORIGIN || '*',
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  // Attempt to initialize Redis Adapter for multi-instance scalability
  try {
    redisPubClient = createClient({
      url: env.REDIS_URL,
      socket: {
        reconnectStrategy: (retries) => (retries > 1 ? false : 50),
        connectTimeout: 1000,
      },
    });
    redisSubClient = redisPubClient.duplicate();

    redisPubClient.on('error', (err) => {
      logger.warn(`[Socket.IO Redis Pub] Client error: ${err.message}`);
    });
    redisSubClient.on('error', (err) => {
      logger.warn(`[Socket.IO Redis Sub] Client error: ${err.message}`);
    });

    await Promise.all([redisPubClient.connect(), redisSubClient.connect()]);
    io.adapter(createAdapter(redisPubClient, redisSubClient));
    logger.info('🚀 Socket.IO configured with Redis Adapter for multi-instance scaling.');
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.warn(
      `⚠️ Redis adapter could not be connected (${msg}). Falling back to in-memory Socket.IO adapter.`
    );
  }

  // =========================================================================
  // 1. STAFF SOCKETS (Default Namespace: "/")
  // =========================================================================
  io.use((socket, next) => {
    try {
      const authHeader = socket.handshake.headers.authorization;
      const rawToken =
        socket.handshake.auth?.token ||
        (authHeader && authHeader.startsWith('Bearer ')
          ? authHeader.substring(7)
          : null);

      if (!rawToken) {
        return next(new Error('Authentication error: Access token required'));
      }

      const decoded = verifyAccessToken(rawToken);
      (socket.data as StaffSocketData).user = decoded;
      return next();
    } catch {
      return next(new Error('Authentication error: Invalid or expired access token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const user = (socket.data as StaffSocketData).user;
    if (!user || !user.restaurantId) {
      socket.disconnect(true);
      return;
    }

    const staffRoom = `restaurant:${user.restaurantId}`;
    socket.join(staffRoom);
    logger.info(
      `[Staff Socket] User ${user.userId} (${user.role}) connected: ${socket.id} -> joined ${staffRoom}`
    );

    socket.on('disconnect', () => {
      logger.info(`[Staff Socket] User ${user.userId} disconnected: ${socket.id}`);
    });
  });

  // =========================================================================
  // 2. CUSTOMER SOCKETS (Public Namespace: "/customer")
  // =========================================================================
  const customerNamespace = io.of('/customer');

  // Verification helper for table token & session
  async function verifyAndJoinCustomerSession(
    socket: Socket,
    sessionId: string,
    tableToken: string,
    slug?: string
  ): Promise<boolean> {
    try {
      if (!sessionId || !tableToken) return false;

      // Find session and verify table token
      const session = await prisma.tableSession.findUnique({
        where: { id: sessionId },
        include: {
          table: {
            include: {
              restaurant: true,
            },
          },
        },
      });

      if (!session || !session.table || !session.table.isActive) {
        return false;
      }

      if (session.table.qrToken !== tableToken) {
        return false;
      }

      if (slug && session.table.restaurant.slug !== slug) {
        return false;
      }

      const sessionRoom = `session:${sessionId}`;
      socket.join(sessionRoom);
      logger.info(
        `[Customer Socket] Socket ${socket.id} verified and joined ${sessionRoom}`
      );
      return true;
    } catch (err) {
      logger.error('[Customer Socket] Session verification error:', err);
      return false;
    }
  }

  customerNamespace.on('connection', async (socket: Socket) => {
    logger.info(`[Customer Socket] Client connected: ${socket.id}`);

    // If client supplied auth details during handshake, verify immediately
    const handshakeAuth = socket.handshake.auth as {
      sessionId?: string;
      tableToken?: string;
      slug?: string;
    };

    if (handshakeAuth?.sessionId && handshakeAuth?.tableToken) {
      await verifyAndJoinCustomerSession(
        socket,
        handshakeAuth.sessionId,
        handshakeAuth.tableToken,
        handshakeAuth.slug
      );
    }

    // Client join event: socket.emit('join-session', { sessionId, tableToken, slug }, ack)
    socket.on(
      'join-session',
      async (
        payload: { sessionId: string; tableToken: string; slug?: string },
        callback?: (res: { status: 'ok' | 'error'; message?: string }) => void
      ) => {
        const { sessionId, tableToken, slug } = payload || {};
        const success = await verifyAndJoinCustomerSession(
          socket,
          sessionId,
          tableToken,
          slug
        );

        if (success) {
          if (typeof callback === 'function') {
            callback({ status: 'ok' });
          }
        } else {
          if (typeof callback === 'function') {
            callback({
              status: 'error',
              message: 'Invalid session or table token verification failed',
            });
          }
        }
      }
    );

    socket.on('disconnect', () => {
      logger.info(`[Customer Socket] Client disconnected: ${socket.id}`);
    });
  });

  return io;
}

/**
 * Access the active Socket.IO server instance.
 */
export function getIO(): SocketIOServer | null {
  return io;
}

/**
 * Emits order.created immediately when an order is created.
 * - Staff room restaurant:{restaurantId} gets full staff payload.
 * - Customer room session:{sessionId} gets sanitized public payload.
 */
export function emitOrderCreated(
  restaurantId: string,
  sessionId: string,
  order: any
): void {
  if (!io) return;

  const staffRoom = `restaurant:${restaurantId}`;
  const customerRoom = `session:${sessionId}`;

  // 1. Emit to Staff
  const staffPayload: StaffOrderPayload = {
    ...sanitizeOrderForCustomer(order),
    restaurantId,
    tableId: order.tableId,
    tableNumber: order.table?.tableNumber || '',
    sessionId,
    rejectReason: order.rejectReason,
    cancelledBy: order.cancelledBy,
    notes: order.notes,
  };
  io.to(staffRoom).emit('order.created', staffPayload);

  // 2. Emit to Customers (sanitized public fields only)
  const publicPayload = sanitizeOrderForCustomer(order);
  io.of('/customer').to(customerRoom).emit('order.created', publicPayload);
}

/**
 * Emits order.updated to staff and customers.
 * - Staff room restaurant:{restaurantId} gets full staff payload.
 * - Customer room session:{sessionId} gets sanitized public payload (id, orderNo, status, items, totals).
 */
export function emitOrderUpdated(
  restaurantId: string,
  sessionId: string,
  order: any
): void {
  if (!io) return;

  const staffRoom = `restaurant:${restaurantId}`;
  const customerRoom = `session:${sessionId}`;

  // 1. Staff Event
  const staffPayload: StaffOrderPayload = {
    ...sanitizeOrderForCustomer(order),
    restaurantId,
    tableId: order.tableId,
    tableNumber: order.table?.tableNumber || '',
    sessionId,
    rejectReason: order.rejectReason,
    cancelledBy: order.cancelledBy,
    notes: order.notes,
  };
  io.to(staffRoom).emit('order.updated', staffPayload);

  // 2. Customer Event (NEVER send internal data to customers)
  const publicPayload = sanitizeOrderForCustomer(order);
  io.of('/customer').to(customerRoom).emit('order.updated', publicPayload);
}

/**
 * Emits session.updated to staff room restaurant:{restaurantId}.
 */
export function emitSessionUpdated(
  restaurantId: string,
  session: any
): void {
  if (!io) return;

  const staffRoom = `restaurant:${restaurantId}`;
  const payload: SessionUpdatedPayload = {
    id: session.id,
    tableId: session.tableId,
    tableNumber: session.table?.tableNumber || '',
    status: session.status,
    openedAt: session.openedAt,
    lastOrderAt: session.lastOrderAt,
    closedAt: session.closedAt,
    closedBy: session.closedBy,
  };

  io.to(staffRoom).emit('session.updated', payload);
}

/**
 * Closes Socket.IO and Redis connections gracefully.
 */
export async function closeSocketIO(): Promise<void> {
  if (io) {
    io.close();
    io = null;
  }
  if (redisPubClient) {
    await redisPubClient.quit().catch(() => {});
    redisPubClient = null;
  }
  if (redisSubClient) {
    await redisSubClient.quit().catch(() => {});
    redisSubClient = null;
  }
}

/**
 * Checks Redis connectivity for readiness probes
 */
export async function checkRedisHealth(): Promise<boolean> {
  if (redisPubClient && redisPubClient.isOpen) {
    try {
      const pong = await redisPubClient.ping();
      return pong === 'PONG';
    } catch {
      return false;
    }
  }

  try {
    const probe = createClient({
      url: env.REDIS_URL,
      socket: {
        connectTimeout: 1500,
        reconnectStrategy: false,
      },
    });
    probe.on('error', () => {});
    await probe.connect();
    const pong = await probe.ping();
    await probe.quit().catch(() => {});
    return pong === 'PONG';
  } catch {
    return false;
  }
}
