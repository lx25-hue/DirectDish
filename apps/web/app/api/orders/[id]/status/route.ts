import { NextRequest, NextResponse } from 'next/server';
import { dbUpdateOrderStatus, dbSetTableOccupied } from '@/lib/supabase-db';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const body = await req.json();
    const { status, reason } = body;

    const updated = await dbUpdateOrderStatus(id, status, reason);
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    // If order was rejected, cancelled, or finished/cleared, release table if applicable
    if (['REJECTED', 'CANCELLED'].includes(status) && updated.table_id) {
      await dbSetTableOccupied(updated.table_id, false);
    }

    return NextResponse.json({
      success: true,
      data: {
        id: updated.id,
        orderNo: updated.order_no,
        status: updated.status,
        customerNote: updated.customer_note,
        updatedAt: updated.updated_at,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
