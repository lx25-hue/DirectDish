import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import { tablesController } from './tables.controller';

export const tablesRouter = Router();

// All tables endpoints require authentication and are tenant-scoped
tablesRouter.use(requireAuth);

tablesRouter.post('/', (req, res) =>
  tablesController.createTable(req, res)
);

tablesRouter.get('/', (req, res) =>
  tablesController.listTables(req, res)
);

// Specific routes before parameterized :id route
tablesRouter.get('/live', (req, res) =>
  tablesController.getLiveTables(req, res)
);

tablesRouter.get('/qr-sheet', (req, res) =>
  tablesController.getTableQrSheet(req, res)
);

tablesRouter.get('/:id', (req, res) =>
  tablesController.getTable(req, res)
);

tablesRouter.put('/:id', (req, res) =>
  tablesController.updateTable(req, res)
);

tablesRouter.patch('/:id/deactivate', (req, res) =>
  tablesController.deactivateTable(req, res)
);

tablesRouter.delete('/:id', (req, res) =>
  tablesController.deactivateTable(req, res)
);

tablesRouter.get('/:id/qr', (req, res) =>
  tablesController.getTableQr(req, res)
);

// POST /tables/:id/regenerate-qr
tablesRouter.post('/:id/regenerate-qr', (req, res) =>
  tablesController.regenerateQr(req, res)
);
