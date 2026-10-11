import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { Role } from '@prisma/client';
import { prisma } from '../../config/prisma';
import {
  CreateRestaurantInput,
  CreateOwnerInput,
  BulkCreateTablesInput,
} from './admin.schema';

export interface AdminActor {
  userId: string;
  name?: string;
  ip?: string;
}

export class AdminService {
  /**
   * Helper to write an audit log entry for super-admin actions
   */
  private async writeAuditLog(
    actor: AdminActor,
    action: string,
    targetType: string,
    targetId: string | null,
    metadata?: Record<string, any>
  ) {
    try {
      if ((prisma as any).auditLog) {
        await (prisma as any).auditLog.create({
          data: {
            userId: actor.userId,
            userName: actor.name || 'Super Admin',
            action,
            targetType,
            targetId,
            metadata: metadata || null,
            ipAddress: actor.ip || null,
          },
        });
      }
    } catch (err) {
      console.error('[AuditLog] Failed to record audit log:', err);
    }
  }

  /**
   * Creates a new restaurant tenant
   */
  async createRestaurant(input: CreateRestaurantInput, actor: AdminActor) {
    const existing = await prisma.restaurant.findUnique({
      where: { slug: input.slug },
    });

    if (existing) {
      throw new Error(`A restaurant with slug '${input.slug}' already exists.`);
    }

    const settings = {
      acceptingOrders: input.acceptingOrders ?? true,
      autoAccept: input.autoAccept ?? false,
      taxPercent: input.taxPercent ?? 0,
      showPricesToCustomer: input.showPricesToCustomer ?? true,
    };

    const restaurant = await prisma.restaurant.create({
      data: {
        name: input.name,
        slug: input.slug,
        phone: input.phone,
        isActive: true,
        settings,
      },
    });

    await this.writeAuditLog(actor, 'CREATE_RESTAURANT', 'RESTAURANT', restaurant.id, {
      name: restaurant.name,
      slug: restaurant.slug,
      settings,
    });

    return restaurant;
  }

  /**
   * Creates a restaurant owner account (Role: ADMIN)
   */
  async createOwner(restaurantId: string, input: CreateOwnerInput, actor: AdminActor) {
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
    });

    if (!restaurant) {
      throw new Error(`Restaurant with ID '${restaurantId}' not found.`);
    }

    const existingUser = await prisma.user.findFirst({
      where: {
        phone: input.phone,
        restaurantId,
      },
    });

    if (existingUser) {
      throw new Error(`A user with phone '${input.phone}' already exists for this restaurant.`);
    }

    const passwordHash = await bcrypt.hash(input.password, 10);

    const owner = await prisma.user.create({
      data: {
        restaurantId,
        name: input.name,
        phone: input.phone,
        passwordHash,
        role: Role.ADMIN,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        phone: true,
        role: true,
        restaurantId: true,
        createdAt: true,
      },
    });

    await this.writeAuditLog(actor, 'CREATE_OWNER', 'USER', owner.id, {
      restaurantId,
      name: owner.name,
      phone: owner.phone,
      role: 'ADMIN',
    });

    return owner;
  }

  /**
   * Bulk-creates N tables with cryptographically unique QR tokens
   */
  async bulkCreateTables(
    restaurantId: string,
    input: BulkCreateTablesInput,
    actor: AdminActor
  ) {
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
    });

    if (!restaurant) {
      throw new Error(`Restaurant with ID '${restaurantId}' not found.`);
    }

    const createdTables = [];
    const prefix = input.prefix ?? 'Table ';
    const startingNum = input.startingNumber ?? 1;

    for (let i = 0; i < input.count; i++) {
      const tableNumber = `${prefix}${startingNum + i}`;

      // Check if table number already exists
      const existing = await prisma.table.findFirst({
        where: { restaurantId, tableNumber },
      });

      if (existing) {
        continue; // Skip duplicate numbers
      }

      // 16 bytes = 22 characters URL-safe base64url string
      const qrToken = crypto.randomBytes(16).toString('base64url');

      const table = await prisma.table.create({
        data: {
          restaurantId,
          tableNumber,
          capacity: input.capacity ?? 4,
          qrToken,
          isActive: true,
        },
      });

      createdTables.push(table);
    }

    await this.writeAuditLog(actor, 'BULK_CREATE_TABLES', 'RESTAURANT', restaurantId, {
      requestedCount: input.count,
      createdCount: createdTables.length,
      prefix,
      startingNumber: startingNum,
    });

    return {
      createdCount: createdTables.length,
      tables: createdTables,
    };
  }

  /**
   * Lists all restaurants with activity overview, order volumes, and table counts
   */
  async listRestaurants() {
    const restaurants = await prisma.restaurant.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: {
            tables: true,
            orders: true,
            sessions: true,
          },
        },
      },
    });

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const stats = await Promise.all(
      restaurants.map(async (r) => {
        // Count orders placed today
        const ordersToday = await prisma.order.count({
          where: {
            restaurantId: r.id,
            createdAt: { gte: startOfDay },
          },
        });

        // Count open sessions
        const openSessions = await prisma.tableSession.count({
          where: {
            restaurantId: r.id,
            status: 'OPEN',
          },
        });

        // Last activity (latest order)
        const lastOrder = await prisma.order.findFirst({
          where: { restaurantId: r.id },
          orderBy: { createdAt: 'desc' },
          select: { createdAt: true },
        });

        // Owner info
        const owner = await prisma.user.findFirst({
          where: { restaurantId: r.id, role: Role.ADMIN },
          select: { name: true, phone: true },
        });

        return {
          id: r.id,
          name: r.name,
          slug: r.slug,
          phone: r.phone,
          isActive: r.isActive,
          createdAt: r.createdAt,
          tableCount: r._count.tables,
          totalOrders: r._count.orders,
          ordersToday,
          openSessions,
          lastActivityAt: lastOrder?.createdAt || r.updatedAt,
          owner: owner || null,
        };
      })
    );

    return stats;
  }

  /**
   * Toggles restaurant active status (enable / disable restaurant)
   */
  async toggleRestaurantStatus(
    restaurantId: string,
    isActive: boolean,
    actor: AdminActor
  ) {
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
    });

    if (!restaurant) {
      throw new Error(`Restaurant with ID '${restaurantId}' not found.`);
    }

    const updated = await prisma.restaurant.update({
      where: { id: restaurantId },
      data: { isActive },
    });

    await this.writeAuditLog(actor, 'TOGGLE_RESTAURANT_STATUS', 'RESTAURANT', restaurantId, {
      name: restaurant.name,
      previousStatus: restaurant.isActive,
      newStatus: isActive,
    });

    return updated;
  }

  /**
   * Resets the owner password for a restaurant
   */
  async resetOwnerPassword(
    restaurantId: string,
    newPassword: string,
    actor: AdminActor
  ) {
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
    });

    if (!restaurant) {
      throw new Error(`Restaurant with ID '${restaurantId}' not found.`);
    }

    const owner = await prisma.user.findFirst({
      where: {
        restaurantId,
        role: Role.ADMIN,
      },
    });

    if (!owner) {
      throw new Error(`No owner account found for restaurant '${restaurant.name}'.`);
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);

    await prisma.user.update({
      where: { id: owner.id },
      data: { passwordHash },
    });

    await this.writeAuditLog(actor, 'RESET_OWNER_PASSWORD', 'USER', owner.id, {
      restaurantId,
      restaurantName: restaurant.name,
      ownerPhone: owner.phone,
    });

    return {
      success: true,
      message: `Password for owner ${owner.phone} has been reset successfully.`,
    };
  }

  /**
   * Retrieves recent audit logs
   */
  async listAuditLogs(limit = 50) {
    if (!(prisma as any).auditLog) {
      return [];
    }

    return await (prisma as any).auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }
}

export const adminService = new AdminService();
