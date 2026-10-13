import { NextRequest, NextResponse } from 'next/server';
import { dbToggleMenuItemAvailability } from '@/lib/supabase-db';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const body = await req.json();
    const isAvailable = Boolean(body.isAvailable);

    const updated = await dbToggleMenuItemAvailability(id, isAvailable);
    if (!updated) {
      return NextResponse.json({ success: false, error: 'Menu item not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: {
        id: updated.id,
        categoryId: updated.category_id,
        name: updated.name,
        price: updated.price,
        isAvailable: updated.is_available,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
