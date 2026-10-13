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

    let items = await dbGetMenuItems(targetId);

    // Auto-seed initial items if empty
    if (items.length === 0) {
      const { dbGetCategories } = await import('@/lib/supabase-db');
      const cats = await dbGetCategories(targetId);
      const startersCat = cats.find((c) => c.name.toLowerCase().includes('starter')) || cats[0];
      const mainsCat = cats.find((c) => c.name.toLowerCase().includes('main')) || cats[1] || cats[0];
      const breadsCat = cats.find((c) => c.name.toLowerCase().includes('bread')) || cats[2] || cats[0];
      const dessertsCat = cats.find((c) => c.name.toLowerCase().includes('dessert')) || cats[3] || cats[0];
      const drinksCat = cats.find((c) => c.name.toLowerCase().includes('bev') || c.name.toLowerCase().includes('drink')) || cats[4] || cats[0];

      if (startersCat) {
        await dbCreateMenuItem({
          restaurantId: targetId,
          categoryId: startersCat.id,
          name: 'Crispy Veg Spring Rolls',
          description: 'Golden fried rolls with vegetables & glass noodles. Served with sweet chilli dip.',
          price: 22000,
          isVeg: true,
          isAvailable: true,
          displayOrder: 0,
        });
        await dbCreateMenuItem({
          restaurantId: targetId,
          categoryId: startersCat.id,
          name: 'Paneer Tikka',
          description: 'Tandoor-charred spiced cottage cheese with peppers and onions.',
          price: 28000,
          isVeg: true,
          isAvailable: true,
          displayOrder: 1,
        });
      }
      if (mainsCat) {
        await dbCreateMenuItem({
          restaurantId: targetId,
          categoryId: mainsCat.id,
          name: 'Butter Chicken',
          description: 'Classic creamy tomato gravy with tender chicken tikka.',
          price: 38000,
          isVeg: false,
          isAvailable: true,
          displayOrder: 0,
        });
        await dbCreateMenuItem({
          restaurantId: targetId,
          categoryId: mainsCat.id,
          name: 'Dal Makhani',
          description: 'Slow-simmered black lentils with butter and cream.',
          price: 26000,
          isVeg: true,
          isAvailable: true,
          displayOrder: 1,
        });
      }
      if (breadsCat) {
        await dbCreateMenuItem({
          restaurantId: targetId,
          categoryId: breadsCat.id,
          name: 'Butter Naan',
          description: 'Clay-oven baked leavened bread brushed with melted butter.',
          price: 8000,
          isVeg: true,
          isAvailable: true,
          displayOrder: 0,
        });
      }
      if (dessertsCat) {
        await dbCreateMenuItem({
          restaurantId: targetId,
          categoryId: dessertsCat.id,
          name: 'Gulab Jamun',
          description: 'Warm milk dumplings in aromatic cardamom sugar syrup.',
          price: 14000,
          isVeg: true,
          isAvailable: true,
          displayOrder: 0,
        });
      }
      if (drinksCat) {
        await dbCreateMenuItem({
          restaurantId: targetId,
          categoryId: drinksCat.id,
          name: 'Mango Lassi',
          description: 'Rich blended yoghurt with sweet Alphonso mango.',
          price: 16000,
          isVeg: true,
          isAvailable: true,
          displayOrder: 0,
        });
      }

      items = await dbGetMenuItems(targetId);
    }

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
