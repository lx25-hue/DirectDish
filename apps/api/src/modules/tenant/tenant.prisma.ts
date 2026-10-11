import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../config/prisma';

/**
 * Creates an officially scoped Prisma Client extension.
 * Automatically injects `restaurantId` into all query operations for tenant models,
 * guaranteeing row-level multi-tenant isolation.
 */
export const createTenantPrisma = (
  restaurantId: string,
  client: PrismaClient = defaultPrisma
) => {
  if (!restaurantId || typeof restaurantId !== 'string') {
    throw new Error(
      'Tenant isolation error: A valid restaurantId from the auth token is required.'
    );
  }

  return client.$extends({
    name: `tenant-scope-${restaurantId}`,
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }: any) {
          // List of multi-tenant models bound to restaurantId
          const tenantScopedModels = [
            'Order',
            'MenuItem',
            'Category',
            'Table',
            'TableSession',
            'User',
          ];

          if (tenantScopedModels.includes(model)) {
            // Read queries: inject restaurantId into where filter
            if (
              ['findMany', 'findFirst', 'count', 'groupBy', 'aggregate'].includes(
                operation
              )
            ) {
              args.where = { ...(args.where || {}), restaurantId };
            }

            // Create queries: force restaurantId on created entity
            if (operation === 'create') {
              args.data = { ...(args.data || {}), restaurantId };
            }

            // CreateMany queries: inject restaurantId on all entries
            if (operation === 'createMany') {
              if (Array.isArray(args.data)) {
                args.data = args.data.map((item: any) => ({
                  ...item,
                  restaurantId,
                }));
              } else {
                args.data = { ...(args.data || {}), restaurantId };
              }
            }

            // Update/Delete queries: ensure mutations are strictly scoped to this restaurant
            if (
              ['update', 'updateMany', 'delete', 'deleteMany'].includes(operation)
            ) {
              args.where = { ...(args.where || {}), restaurantId };
            }
          }

          return query(args);
        },
      },
    },
  });
};

/**
 * Type alias for tenant-scoped extended Prisma Client
 */
export type TenantPrismaClient = ReturnType<typeof createTenantPrisma>;

/**
 * Factory helper: creates a tenant-scoped Prisma wrapper for a given restaurantId.
 * Always pass `req.user.restaurantId` from the verified token.
 */
export const getTenantPrisma = (
  restaurantId: string,
  client?: PrismaClient
): TenantPrismaClient => {
  return createTenantPrisma(restaurantId, client);
};

/**
 * Abstract Repository Base class.
 * All domain repositories extending this class have `this.db` and `this.restaurantId`
 * bound strictly to the authenticated tenant.
 */
export abstract class BaseTenantRepository {
  protected readonly restaurantId: string;
  protected readonly db: TenantPrismaClient;

  constructor(restaurantId: string, client?: PrismaClient) {
    if (!restaurantId || typeof restaurantId !== 'string') {
      throw new Error(
        'BaseTenantRepository error: missing or invalid restaurantId. Queries must filter by req.user.restaurantId.'
      );
    }
    this.restaurantId = restaurantId;
    this.db = getTenantPrisma(restaurantId, client);
  }
}

/**
 * Scoped execution helper for running a block of logic within a tenant context
 */
export const withTenant = async <T>(
  restaurantId: string,
  fn: (db: TenantPrismaClient) => Promise<T>,
  client?: PrismaClient
): Promise<T> => {
  const tenantDb = getTenantPrisma(restaurantId, client);
  return fn(tenantDb);
};
