import { NextRequest, NextResponse } from 'next/server';
import {
  dbGetRestaurantBySlug,
  dbGetCategories,
  dbGetMenuItems,
  dbGetTables,
  dbGetTableByToken,
} from '@/lib/supabase-db';

function parseTableNumber(token?: string | null): { tableNumber: string; numeric: number } {
  if (!token) return { tableNumber: 'Table 1', numeric: 1 };
  const clean = decodeURIComponent(token).trim();
  const match = clean.match(/table[-_]?(\d+)/i) || clean.match(/t[-_]?(\d+)/i) || clean.match(/(\d+)/);
  if (match && match[1]) {
    const num = parseInt(match[1], 10);
    return { tableNumber: `Table ${num}`, numeric: num };
  }
  return { tableNumber: 'Table 1', numeric: 1 };
}

export async function GET(
  req: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const { slug } = params;
    const token = req.nextUrl.searchParams.get('token');
    const { tableNumber } = parseTableNumber(token);

    // 1. Resolve restaurant from Supabase
    let rest = await dbGetRestaurantBySlug(slug);

    let restaurantName = slug
      .split(/[-_]/)
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ') || 'DirectDish Dining';

    let settings = {
      acceptingOrders: true,
      autoAccept: false,
      taxPercent: 5,
      showPricesToCustomer: true,
      brandColor: '#ea580c',
    };

    let isOccupied = false;
    let menuCategories: any[] = [];

    if (rest) {
      restaurantName = rest.name || restaurantName;
      if (rest.settings) {
        settings = {
          acceptingOrders: rest.settings.acceptingOrders !== false,
          autoAccept: Boolean(rest.settings.autoAccept),
          taxPercent: Number(rest.settings.taxPercent) || 5,
          showPricesToCustomer: rest.settings.showPricesToCustomer !== false,
          brandColor: rest.settings.brandColor || '#ea580c',
        };
      }

      // Check table status
      if (token) {
        const table = await dbGetTableByToken(token);
        if (table) {
          isOccupied = Boolean(table.is_occupied);
        }
      }

      // 2. Fetch categories and menu items from Supabase
      const categories = await dbGetCategories(rest.id);
      const items = await dbGetMenuItems(rest.id);

      if (categories.length > 0 && items.length > 0) {
        menuCategories = categories
          .map((cat) => ({
            id: cat.id,
            name: cat.name,
            displayOrder: cat.display_order,
            items: items
              .filter((it) => it.category_id === cat.id)
              .map((it) => ({
                id: it.id,
                name: it.name,
                description: it.description || null,
                price: it.price,
                displayOrder: it.display_order,
                isAvailable: it.is_available,
                isVeg: it.is_veg,
                imageUrl: it.image_url || null,
              })),
          }))
          .filter((cat) => cat.items.length > 0);
      }
    }

    return NextResponse.json({
      status: 'success',
      data: {
        restaurant: {
          name: restaurantName,
          slug,
          settings,
        },
        table: {
          tableNumber,
          capacity: 4,
          isOccupied,
        },
        menu: menuCategories,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
