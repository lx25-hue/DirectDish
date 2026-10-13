import { NextRequest, NextResponse } from 'next/server';
import { dbGetMenuItems, dbCreateMenuItem, dbGetRestaurantBySlug } from '@/lib/supabase-db';

export async function GET(req: NextRequest) {
  try {
    const restaurantId = req.nextUrl.searchParams.get('restaurantId') || req.headers.get('x-restaurant-id');
    const restaurantSlug = req.nextUrl.searchParams.get('slug') || req.headers.get('x-restaurant-slug');

    let targetId = restaurantId;
    if (!targetId && restaurantSlug) {
      const rest = await dbGetRestaurantBySlug(restaurantSlug);
      if (rest) targetId = rest.id;
    }
    if (!targetId) {
      targetId = '421320c0-c8ca-4bc4-bdf9-af88d9fd2104';
    }

    const items = await dbGetMenuItems(targetId);
    const mapped = items.map((i) => ({
      id: i.id,
      categoryId: i.category_id,
      name: i.name,
      description: i.description || null,
      price: i.price,
      imageUrl: i.image_url || null,
      isVeg: i.is_veg,
      isAvailable: i.is_available,
      displayOrder: i.display_order ?? 0,
    }));

    return NextResponse.json({ success: true, data: mapped });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message, data: [] }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      categoryId,
      name,
      description,
      price,
      imageUrl,
      isVeg = false,
      isAvailable = true,
      displayOrder = 0,
      restaurantId,
      slug,
    } = body;

    let targetId = restaurantId || req.headers.get('x-restaurant-id');
    if (!targetId && slug) {
      const rest = await dbGetRestaurantBySlug(slug);
      if (rest) targetId = rest.id;
    }
    if (!targetId) {
      targetId = '421320c0-c8ca-4bc4-bdf9-af88d9fd2104';
    }

    const created = await dbCreateMenuItem({
      restaurantId: targetId,
      categoryId,
      name,
      description,
      price: Number(price) || 0,
      imageUrl,
      isVeg: Boolean(isVeg),
      isAvailable: isAvailable !== false,
      displayOrder: Number(displayOrder) || 0,
    });

    if (!created) {
      return NextResponse.json({ success: false, error: 'Failed to create menu item' }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      data: {
        id: created.id,
        categoryId: created.category_id,
        name: created.name,
        description: created.description,
        price: created.price,
        imageUrl: created.image_url,
        isVeg: created.is_veg,
        isAvailable: created.is_available,
        displayOrder: created.display_order,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
