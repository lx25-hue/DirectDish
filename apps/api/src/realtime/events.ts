import { OrderStatus } from '@prisma/client';

export interface PublicOrderItem {
  name: string;
  price: number;
  quantity: number;
  notes?: string | null;
}

export interface PublicOrderPayload {
  id: string;
  orderNo: number;
  status: OrderStatus;
  items: PublicOrderItem[];
  subtotal: number;
  tax: number;
  total: number;
  customerNote?: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface StaffOrderPayload extends PublicOrderPayload {
  restaurantId: string;
  tableId: string;
  tableNumber: string;
  sessionId: string;
  rejectReason?: string | null;
  cancelledBy?: string | null;
  notes?: string | null;
}

export interface SessionUpdatedPayload {
  id: string;
  tableId: string;
  tableNumber: string;
  status: 'OPEN' | 'CLOSED';
  openedAt: Date | string;
  lastOrderAt: Date | string;
  closedAt?: Date | string | null;
  closedBy?: string | null;
}

/**
 * Strips internal fields from an order object, returning only public fields safe for customers.
 */
export function sanitizeOrderForCustomer(order: any): PublicOrderPayload {
  return {
    id: order.id,
    orderNo: order.orderNo,
    status: order.status,
    items: (order.items || []).map((item: any) => ({
      name: item.name,
      price: item.price,
      quantity: item.quantity,
      notes: item.notes || null,
    })),
    subtotal: order.subtotal,
    tax: order.tax,
    total: order.total,
    customerNote: order.customerNote || null,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

/**
 * Cursor helper for polling fallback:
 * Formats a cursor as ${updatedAt.toISOString()}_${id}
 */
export function formatCursor(updatedAt: Date | string, id: string): string {
  const iso = typeof updatedAt === 'string' ? new Date(updatedAt).toISOString() : updatedAt.toISOString();
  return `${iso}_${id}`;
}

/**
 * Parses a cursor string into its constituent Date and ID components.
 */
export function parseCursor(cursor?: string | null): { updatedAt: Date; id: string } | null {
  if (!cursor || typeof cursor !== 'string') return null;

  const separatorIndex = cursor.lastIndexOf('_');
  if (separatorIndex === -1) return null;

  const timePart = cursor.substring(0, separatorIndex);
  const id = cursor.substring(separatorIndex + 1);

  const date = isNaN(Number(timePart)) ? new Date(timePart) : new Date(Number(timePart));
  if (isNaN(date.getTime()) || !id) return null;

  return { updatedAt: date, id };
}
