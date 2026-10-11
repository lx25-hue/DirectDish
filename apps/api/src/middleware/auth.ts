import { Request, Response, NextFunction } from 'express';
import { Role } from '@prisma/client';
import { verifyAccessToken, AuthUserPayload } from '../utils/tokens';
import { getTenantPrisma, TenantPrismaClient } from '../modules/tenant/tenant.prisma';
import { prisma } from '../config/prisma';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUserPayload;
      db?: TenantPrismaClient;
      id?: string;
      log?: import('pino').Logger;
    }
  }
}

/**
 * Middleware: requireAuth
 * Extracts JWT Bearer token from Authorization header,
 * verifies validity, sets `req.user = { userId, restaurantId, role }`,
 * and auto-binds tenant database client to `req.db`.
 */
export const requireAuth = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      status: 'error',
      statusCode: 401,
      message: 'Authentication required. Missing or malformed Authorization header.',
    });
  }

  const token = authHeader.split(' ')[1];

  try {
    const payload = verifyAccessToken(token);

    // Attach decoded user info from token
    req.user = payload;

    // For SUPER_ADMIN, bind global prisma client
    if (payload.role === Role.SUPER_ADMIN) {
      req.db = prisma as any;
      return next();
    }

    if (!payload.restaurantId) {
      return res.status(403).json({
        status: 'error',
        statusCode: 403,
        message: 'Access denied: token is missing required restaurant tenant context.',
      });
    }

    // Critical rule enforcement: auto-bind tenant database client
    // using the token's authenticated restaurantId
    req.db = getTenantPrisma(payload.restaurantId);

    next();
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Invalid or expired token';
    return res.status(401).json({
      status: 'error',
      statusCode: 401,
      message: `Authentication failed: ${message}`,
    });
  }
};

/**
 * Middleware: requireRole
 * Enforces role-based access control. Must be used AFTER `requireAuth`.
 */
export const requireRole = (...allowedRoles: Role[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        status: 'error',
        statusCode: 401,
        message: 'Authentication required before role verification.',
      });
    }

    // Role hierarchy & alias support:
    // SUPER_ADMIN and ADMIN have authority over MANAGER/WAITER/KITCHEN permissions
    const userRole = req.user.role;
    const hasPermission =
      allowedRoles.includes(userRole) ||
      userRole === Role.SUPER_ADMIN ||
      (userRole === Role.ADMIN && (allowedRoles.includes(Role.MANAGER) || allowedRoles.includes(Role.WAITER)));

    if (!hasPermission) {
      return res.status(403).json({
        status: 'error',
        statusCode: 403,
        message: `Forbidden: Role '${req.user.role}' is not authorized to access this resource. Required: ${allowedRoles.join(', ')}`,
      });
    }

    next();
  };
};
