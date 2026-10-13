import { NextRequest, NextResponse } from 'next/server';
import { dbGetCategories, dbCreateCategory, dbGetRestaurantBySlug, dbGetRestaurantById } from '@/lib/supabase-db';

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
      // Default to first restaurant in db if none provided
      const { dbGetRestaurants } = await import('@/lib/supabase-db');
      targetId = '421320c0-c8ca-4bc4-bdf9-af88d9fd2104';
    }

    const categories = await dbGetCategories(targetId);
    const mapped = categories.map((c) => ({
      id: c.id,
      name: c.name,
      displayOrder: c.display_order ?? 0,
    }));

    return NextResponse.json({ success: true, data: mapped });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message, data: [] }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, displayOrder = 0, restaurantId, slug } = body;

    let targetId = restaurantId || req.headers.get('x-restaurant-id');
    if (!targetId && slug) {
      const rest = await dbGetRestaurantBySlug(slug);
      if (rest) targetId = rest.id;
    }
    if (!targetId) {
      targetId = '421320c0-c8ca-4bc4-bdf9-af88d9fd2104';
    }

    const created = await dbCreateCategory(targetId, name, displayOrder);
    if (!created) {
      return NextResponse.json({ success: false, error: 'Failed to create category' }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      data: {
        id: created.id,
        name: created.name,
        displayOrder: created.display_order,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
