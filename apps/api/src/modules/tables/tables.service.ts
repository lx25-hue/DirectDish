import crypto from 'crypto';
import qrcode from 'qrcode';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import { getTenantPrisma } from '../tenant/tenant.prisma';
import { CreateTableInput, UpdateTableInput } from './tables.schema';

export class TablesService {
  /**
   * Generates a cryptographically random, URL-safe string of 16+ characters
   */
  private generateQrToken(): string {
    // 16 bytes = 22 characters in base64url, URL-safe and unique
    return crypto.randomBytes(16).toString('base64url');
  }

  /**
   * Creates a table with a unique qrToken
   */
  async createTable(restaurantId: string, input: CreateTableInput) {
    const tenantDb = getTenantPrisma(restaurantId);

    // Check if tableNumber is already taken in this restaurant
    const existingNumber = await tenantDb.table.findFirst({
      where: { tableNumber: input.tableNumber },
    });
    if (existingNumber) {
      throw new Error(`Table number '${input.tableNumber}' already exists in this restaurant.`);
    }

    // Generate unique qrToken in the DB
    let qrToken = this.generateQrToken();
    let isUnique = false;
    let attempts = 0;

    while (!isUnique && attempts < 5) {
      const existingToken = await prisma.table.findUnique({
        where: { qrToken },
      });
      if (!existingToken) {
        isUnique = true;
      } else {
        qrToken = this.generateQrToken();
        attempts++;
      }
    }

    if (!isUnique) {
      throw new Error('Failed to generate unique QR token. Please try again.');
    }

    return tenantDb.table.create({
      data: {
        restaurantId,
        tableNumber: input.tableNumber,
        capacity: input.capacity ?? 4,
        qrToken,
        isActive: true,
      },
    });
  }

  /**
   * Lists tables strictly for this authenticated restaurant
   */
  async listTables(restaurantId: string, activeOnly = false) {
    const tenantDb = getTenantPrisma(restaurantId);
    return tenantDb.table.findMany({
      where: activeOnly ? { isActive: true } : undefined,
      orderBy: { tableNumber: 'asc' },
    });
  }

  /**
   * Gets single table by ID within tenant
   */
  async getTableById(restaurantId: string, tableId: string) {
    const tenantDb = getTenantPrisma(restaurantId);
    const table = await tenantDb.table.findFirst({
      where: { id: tableId },
    });

    if (!table) {
      throw new Error('Table not found or does not belong to this restaurant.');
    }

    return table;
  }

  /**
   * Deactivates a table (isActive = false)
   */
  async deactivateTable(restaurantId: string, tableId: string) {
    const tenantDb = getTenantPrisma(restaurantId);
    await this.getTableById(restaurantId, tableId);

    return tenantDb.table.update({
      where: { id: tableId },
      data: { isActive: false },
    });
  }

  /**
   * Updates table details
   */
  async updateTable(restaurantId: string, tableId: string, input: UpdateTableInput) {
    const tenantDb = getTenantPrisma(restaurantId);
    await this.getTableById(restaurantId, tableId);

    if (input.tableNumber) {
      const existing = await tenantDb.table.findFirst({
        where: {
          tableNumber: input.tableNumber,
          NOT: { id: tableId },
        },
      });
      if (existing) {
        throw new Error(`Table number '${input.tableNumber}' is already in use.`);
      }
    }

    return tenantDb.table.update({
      where: { id: tableId },
      data: input,
    });
  }

  /**
   * Generates a PNG QR code buffer for a table
   * Encodes: {WEB_URL}/r/{restaurantSlug}/t/{qrToken}
   */
  async getTableQrPng(restaurantId: string, tableId: string) {
    const table = await this.getTableById(restaurantId, tableId);

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
    });

    if (!restaurant) {
      throw new Error('Restaurant not found.');
    }

    const qrUrl = `${env.WEB_URL}/r/${restaurant.slug}/t/${table.qrToken}`;

    const pngBuffer = await qrcode.toBuffer(qrUrl, {
      type: 'png',
      width: 450,
      margin: 2,
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    });

    return {
      pngBuffer,
      table,
      restaurant,
      qrUrl,
    };
  }

  /**
   * Generates a printable HTML QR code sheet for all active tables in the restaurant
   */
  async getTableQrSheetHtml(restaurantId: string): Promise<string> {
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
    });

    if (!restaurant) {
      throw new Error('Restaurant not found.');
    }

    const tables = await this.listTables(restaurantId, true);

    // Generate base64 data URLs for all table QRs
    const tableCards = await Promise.all(
      tables.map(async (table) => {
        const qrUrl = `${env.WEB_URL}/r/${restaurant.slug}/t/${table.qrToken}`;
        const dataUrl = await qrcode.toDataURL(qrUrl, {
          width: 320,
          margin: 1,
          color: {
            dark: '#0f172a',
            light: '#ffffff',
          },
        });

        return {
          ...table,
          dataUrl,
          qrUrl,
        };
      })
    );

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${restaurant.name} - Printable Table QR Codes</title>
  <style>
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    }
    body {
      background-color: #f8fafc;
      color: #0f172a;
      padding: 24px;
    }
    .header-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 24px;
      padding-bottom: 16px;
      border-bottom: 2px solid #e2e8f0;
    }
    .header-title h1 {
      font-size: 24px;
      font-weight: 800;
      color: #0f172a;
    }
    .header-title p {
      font-size: 14px;
      color: #64748b;
    }
    .print-btn {
      background-color: #ea580c;
      color: white;
      border: none;
      padding: 10px 20px;
      font-size: 14px;
      font-weight: 600;
      border-radius: 8px;
      cursor: pointer;
    }
    .qr-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 24px;
    }
    .qr-card {
      background: white;
      border: 2px dashed #cbd5e1;
      border-radius: 16px;
      padding: 24px;
      text-align: center;
      page-break-inside: avoid;
      box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);
    }
    .restaurant-name {
      font-size: 14px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 1px;
      color: #ea580c;
      margin-bottom: 8px;
    }
    .scan-prompt {
      font-size: 12px;
      color: #64748b;
      margin-bottom: 12px;
    }
    .qr-img {
      width: 220px;
      height: 220px;
      margin: 0 auto 16px;
      display: block;
      border-radius: 12px;
    }
    .table-badge {
      display: inline-block;
      background-color: #0f172a;
      color: white;
      font-size: 18px;
      font-weight: 800;
      padding: 6px 20px;
      border-radius: 9999px;
      margin-bottom: 8px;
    }
    .subtext {
      font-size: 11px;
      color: #94a3b8;
    }

    @media print {
      body {
        background-color: white;
        padding: 0;
      }
      .print-btn {
        display: none;
      }
      .qr-grid {
        grid-template-columns: repeat(2, 1fr);
        gap: 16px;
      }
      .qr-card {
        border: 2px dashed #94a3b8;
        box-shadow: none;
        break-inside: avoid;
      }
    }
  </style>
</head>
<body>
  <div class="header-bar">
    <div class="header-title">
      <h1>${restaurant.name} &bull; Table QR Sheet</h1>
      <p>Printable table stands & stickers with automated QR checkout</p>
    </div>
    <button class="print-btn" onclick="window.print()">🖨️ Print Sheet / Save as PDF</button>
  </div>

  <div class="qr-grid">
    ${tableCards
      .map(
        (t) => `
      <div class="qr-card">
        <div class="restaurant-name">${restaurant.name}</div>
        <div class="scan-prompt">Scan to View Menu & Order</div>
        <img class="qr-img" src="${t.dataUrl}" alt="Table ${t.tableNumber} QR" />
        <div class="table-badge">Table #${t.tableNumber}</div>
        <div class="subtext">Capacity: ${t.capacity} guests &bull; DirectDish</div>
      </div>
    `
      )
      .join('')}
  </div>
</body>
</html>`;
  }

  /**
   * Regenerates a new qrToken, closes any open session, and invalidates old QR immediately.
   */
  async regenerateQrToken(restaurantId: string, tableId: string) {
    const tenantDb = getTenantPrisma(restaurantId);

    // Verify table belongs to tenant
    const table = await tenantDb.table.findFirst({
      where: { id: tableId },
    });

    if (!table) {
      throw new Error(`Table with ID '${tableId}' not found.`);
    }

    // Generate unique qrToken
    let newQrToken = this.generateQrToken();
    let isUnique = false;
    let attempts = 0;

    while (!isUnique && attempts < 5) {
      const existing = await prisma.table.findUnique({
        where: { qrToken: newQrToken },
      });
      if (!existing) {
        isUnique = true;
      } else {
        newQrToken = this.generateQrToken();
        attempts++;
      }
    }

    if (!isUnique) {
      throw new Error('Failed to generate unique QR token. Please try again.');
    }

    return await prisma.$transaction(async (tx) => {
      // Close any open session on this table
      await tx.tableSession.updateMany({
        where: {
          tableId,
          restaurantId,
          status: 'OPEN',
        },
        data: {
          status: 'CLOSED',
          closedAt: new Date(),
          closedBy: 'STAFF',
        },
      });

      // Update table with new qrToken
      const updatedTable = await tx.table.update({
        where: { id: tableId },
        data: { qrToken: newQrToken },
      });

      return updatedTable;
    });
  }
}

export const tablesService = new TablesService();
