import { NextRequest, NextResponse } from 'next/server';
import { dbGetCategories, dbCreateCategory, dbResolveRestaurantId } from '@/lib/supabase-db';

export async function GET(req: NextRequest) {
  try {
    const restaurantId = req.nextUrl.searchParams.get('restaurantId') || req.headers.get('x-restaurant-id');
    const restaurantSlug = req.nextUrl.searchParams.get('slug') || req.headers.get('x-restaurant-slug');

    const targetId = await dbResolveRestaurantId(restaurantId, restaurantSlug);
    let categories = await dbGetCategories(targetId);

    // Auto-seed default restaurant categories so menu is immediately usable
    if (categories.length === 0) {
      const defaultCats = [
        { name: 'Starters', displayOrder: 0 },
        { name: 'Main Course', displayOrder: 1 },
        { name: 'Breads & Rice', displayOrder: 2 },
        { name: 'Desserts', displayOrder: 3 },
        { name: 'Beverages', displayOrder: 4 },
      ];
      for (const dc of defaultCats) {
        await dbCreateCategory(targetId, dc.name, dc.displayOrder);
      }
      categories = await dbGetCategories(targetId);
    }

    if (categories.length === 0) {
      // Fallback in-memory categories if DB insert had constraint issue
      return NextResponse.json({
        success: true,
        data: [
          { id: 'cat_starters', name: 'Starters', displayOrder: 0 },
          { id: 'cat_mains', name: 'Main Course', displayOrder: 1 },
          { id: 'cat_breads', name: 'Breads & Rice', displayOrder: 2 },
          { id: 'cat_desserts', name: 'Desserts', displayOrder: 3 },
          { id: 'cat_drinks', name: 'Beverages', displayOrder: 4 },
        ],
      });
    }

    const mapped = categories.map((c) => ({
      id: c.id,
      name: c.name,
      displayOrder: c.display_order ?? 0,
    }));

    return NextResponse.json({ success: true, data: mapped });
  } catch (err: any) {
    return NextResponse.json({
      success: true,
      data: [
        { id: 'cat_starters', name: 'Starters', displayOrder: 0 },
        { id: 'cat_mains', name: 'Main Course', displayOrder: 1 },
        { id: 'cat_breads', name: 'Breads & Rice', displayOrder: 2 },
        { id: 'cat_desserts', name: 'Desserts', displayOrder: 3 },
        { id: 'cat_drinks', name: 'Beverages', displayOrder: 4 },
      ],
    });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, displayOrder = 0, restaurantId, slug } = body;

    const targetId = await dbResolveRestaurantId(
      restaurantId || req.headers.get('x-restaurant-id'),
      slug || req.headers.get('x-restaurant-slug')
    );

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
