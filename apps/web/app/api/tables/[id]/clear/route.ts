import { NextRequest, NextResponse } from 'next/server';
import { dbSetTableOccupied, dbGetOrders, dbMarkOrderPaid } from '@/lib/supabase-db';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const tableId = params.id;
    const body = await req.json().catch(() => ({}));
    const { restaurantId, markPaid = true } = body;

    // 1. Mark table free / blank in Supabase
    await dbSetTableOccupied(tableId, false);

    // 2. If markPaid is requested and restaurantId provided, mark all active orders for this table as paid
    if (markPaid && restaurantId) {
      const orders = await dbGetOrders(restaurantId);
      for (const ord of orders) {
        if (ord.table_id === tableId && !['REJECTED', 'CANCELLED'].includes(ord.status)) {
          await dbMarkOrderPaid(ord.id, true);
        }
      }
    }

    return NextResponse.json({
      success: true,
      message: `Table ${tableId} is now blank & free`,
      tableId,
      isOccupied: false,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message },
      { status: 500 }
    );
  }
}
