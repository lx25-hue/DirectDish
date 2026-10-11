import { Request, Response } from 'express';
import { tablesService } from './tables.service';
import { createTableSchema, updateTableSchema } from './tables.schema';

export class TablesController {
  async createTable(req: Request, res: Response) {
    try {
      const input = createTableSchema.parse(req.body);
      const table = await tablesService.createTable(req.user!.restaurantId, input);
      return res.status(201).json({
        status: 'success',
        message: 'Table created successfully',
        data: table,
      });
    } catch (err: unknown) {
      return res.status(400).json({
        status: 'error',
        message: err instanceof Error ? err.message : 'Failed to create table',
      });
    }
  }

  async listTables(req: Request, res: Response) {
    try {
      const tables = await tablesService.listTables(req.user!.restaurantId);
      return res.status(200).json({
        status: 'success',
        data: tables,
      });
    } catch (err: unknown) {
      return res.status(500).json({
        status: 'error',
        message: err instanceof Error ? err.message : 'Failed to list tables',
      });
    }
  }

  async getTable(req: Request, res: Response) {
    try {
      const table = await tablesService.getTableById(
        req.user!.restaurantId,
        req.params.id
      );
      return res.status(200).json({
        status: 'success',
        data: table,
      });
    } catch (err: unknown) {
      return res.status(404).json({
        status: 'error',
        message: err instanceof Error ? err.message : 'Table not found',
      });
    }
  }

  async updateTable(req: Request, res: Response) {
    try {
      const input = updateTableSchema.parse(req.body);
      const table = await tablesService.updateTable(
        req.user!.restaurantId,
        req.params.id,
        input
      );
      return res.status(200).json({
        status: 'success',
        message: 'Table updated successfully',
        data: table,
      });
    } catch (err: unknown) {
      return res.status(400).json({
        status: 'error',
        message: err instanceof Error ? err.message : 'Failed to update table',
      });
    }
  }

  async deactivateTable(req: Request, res: Response) {
    try {
      const table = await tablesService.deactivateTable(
        req.user!.restaurantId,
        req.params.id
      );
      return res.status(200).json({
        status: 'success',
        message: `Table #${table.tableNumber} deactivated successfully`,
        data: table,
      });
    } catch (err: unknown) {
      return res.status(400).json({
        status: 'error',
        message: err instanceof Error ? err.message : 'Failed to deactivate table',
      });
    }
  }

  /**
   * GET /tables/:id/qr -> returns a PNG QR code encoding {WEB_URL}/r/{restaurantSlug}/t/{qrToken}
   */
  async getTableQr(req: Request, res: Response) {
    try {
      const { pngBuffer, table } = await tablesService.getTableQrPng(
        req.user!.restaurantId,
        req.params.id
      );

      res.setHeader('Content-Type', 'image/png');
      res.setHeader(
        'Content-Disposition',
        `inline; filename="table-${table.tableNumber}-qr.png"`
      );
      return res.status(200).send(pngBuffer);
    } catch (err: unknown) {
      return res.status(404).json({
        status: 'error',
        message: err instanceof Error ? err.message : 'Failed to generate QR code',
      });
    }
  }

  /**
   * GET /tables/qr-sheet -> returns a printable HTML page with all table QRs
   */
  async getTableQrSheet(req: Request, res: Response) {
    try {
      const html = await tablesService.getTableQrSheetHtml(req.user!.restaurantId);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.status(200).send(html);
    } catch (err: unknown) {
      return res.status(500).json({
        status: 'error',
        message: err instanceof Error ? err.message : 'Failed to generate QR sheet',
      });
    }
  }

  /**
   * GET /tables/live -> returns every table with open session, active orders, and running estimated total
   */
  async getLiveTables(req: Request, res: Response) {
    try {
      const { OrderService } = await import('../orders/order.service');
      const liveData = await OrderService.getLiveTables(req.user!.restaurantId);
      return res.status(200).json({
        status: 'success',
        data: liveData,
      });
    } catch (err: unknown) {
      return res.status(500).json({
        status: 'error',
        message: err instanceof Error ? err.message : 'Failed to retrieve live tables',
      });
    }
  }

  /**
   * POST /tables/:id/regenerate-qr -> generates new qrToken, closes open session, invalidates old QR
   */
  async regenerateQr(req: Request, res: Response) {
    try {
      const updatedTable = await tablesService.regenerateQrToken(
        req.user!.restaurantId,
        req.params.id
      );

      return res.status(200).json({
        status: 'success',
        message: 'QR code regenerated successfully. Previous QR has been invalidated and session closed.',
        data: {
          id: updatedTable.id,
          tableNumber: updatedTable.tableNumber,
          qrToken: updatedTable.qrToken,
        },
      });
    } catch (err: unknown) {
      return res.status(400).json({
        status: 'error',
        message: err instanceof Error ? err.message : 'Failed to regenerate QR code',
      });
    }
  }
}

export const tablesController = new TablesController();
