import { NextRequest, NextResponse } from 'next/server';
import { dbUpdateMenuItem, dbDeleteMenuItem } from '@/lib/supabase-db';

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const body = await req.json();

    const updated = await dbUpdateMenuItem(id, {
      restaurantId: body.restaurantId || req.headers.get('x-restaurant-id') || undefined,
      categoryId: body.categoryId,
      name: body.name,
      description: body.description,
      price: body.price !== undefined ? Number(body.price) : undefined,
      imageUrl: body.imageUrl,
      isVeg: body.isVeg,
      isAvailable: body.isAvailable,
      displayOrder: body.displayOrder !== undefined ? Number(body.displayOrder) : undefined,
    });

    if (!updated) {
      return NextResponse.json({ success: false, error: 'Menu item not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: {
        id: updated.id,
        categoryId: updated.category_id,
        name: updated.name,
        description: updated.description,
        price: updated.price,
        imageUrl: updated.image_url,
        isVeg: updated.is_veg,
        isAvailable: updated.is_available,
        displayOrder: updated.display_order,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const success = await dbDeleteMenuItem(id);
    return NextResponse.json({ success });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
