import { Router } from 'express';
import { Role } from '@prisma/client';
import { requireAuth, requireRole } from '../../middleware/auth';
import { adminController } from './admin.controller';

export const adminRouter = Router();

// Protect ALL super-admin routes with authentication and Role.SUPER_ADMIN
adminRouter.use(requireAuth, requireRole(Role.SUPER_ADMIN));

// Restaurant management
adminRouter.post('/restaurants', (req, res) => adminController.createRestaurant(req, res));
adminRouter.get('/restaurants', (req, res) => adminController.listRestaurants(req, res));
adminRouter.patch('/restaurants/:id/toggle-status', (req, res) =>
  adminController.toggleRestaurantStatus(req, res)
);

// Restaurant owner onboarding & credentials
adminRouter.post('/restaurants/:id/owner', (req, res) => adminController.createOwner(req, res));
adminRouter.post('/restaurants/:id/reset-owner-password', (req, res) =>
  adminController.resetOwnerPassword(req, res)
);

// Bulk table creation
adminRouter.post('/restaurants/:id/tables/bulk', (req, res) =>
  adminController.bulkCreateTables(req, res)
);

// Audit logs
adminRouter.get('/audit-logs', (req, res) => adminController.listAuditLogs(req, res));
