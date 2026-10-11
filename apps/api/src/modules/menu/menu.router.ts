import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import { menuController } from './menu.controller';

export const menuRouter = Router();

// All menu endpoints require authentication and are tenant-scoped
menuRouter.use(requireAuth);

// ==========================================
// Category Routes
// ==========================================
menuRouter.post('/categories', (req, res) =>
  menuController.createCategory(req, res)
);
menuRouter.get('/categories', (req, res) =>
  menuController.listCategories(req, res)
);
menuRouter.put('/categories/reorder', (req, res) =>
  menuController.reorderCategories(req, res)
);
menuRouter.get('/categories/:id', (req, res) =>
  menuController.getCategory(req, res)
);
menuRouter.put('/categories/:id', (req, res) =>
  menuController.updateCategory(req, res)
);
menuRouter.delete('/categories/:id', (req, res) =>
  menuController.deleteCategory(req, res)
);

// ==========================================
// Menu Item Routes
// ==========================================
menuRouter.post('/items', (req, res) =>
  menuController.createMenuItem(req, res)
);
menuRouter.get('/items', (req, res) =>
  menuController.listMenuItems(req, res)
);
menuRouter.put('/items/reorder', (req, res) =>
  menuController.reorderMenuItems(req, res)
);
menuRouter.get('/items/:id', (req, res) =>
  menuController.getMenuItem(req, res)
);
menuRouter.put('/items/:id', (req, res) =>
  menuController.updateMenuItem(req, res)
);
menuRouter.delete('/items/:id', (req, res) =>
  menuController.deleteMenuItem(req, res)
);
menuRouter.patch('/items/:id/availability', (req, res) =>
  menuController.toggleAvailability(req, res)
);
menuRouter.patch('/items/:id/toggle', (req, res) =>
  menuController.toggleAvailability(req, res)
);
menuRouter.patch('/items/:id/toggle-availability', (req, res) =>
  menuController.toggleAvailability(req, res)
);
