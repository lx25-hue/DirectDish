import { NextRequest, NextResponse } from 'next/server';
import {
  dbGetRestaurantById,
  dbResolveRestaurantId,
  dbGetCategories,
  dbGetMenuItems,
  dbGetTableByToken,
} from '@/lib/supabase-db';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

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

    // 1. Resolve restaurant from Supabase
    const restId = await dbResolveRestaurantId(slug);
    const rest = await dbGetRestaurantById(restId);

    let restaurantName = rest?.name || slug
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

    if (rest?.settings) {
      settings = {
        acceptingOrders: rest.settings.acceptingOrders !== false,
        autoAccept: Boolean(rest.settings.autoAccept),
        taxPercent: Number(rest.settings.taxPercent) || 5,
        showPricesToCustomer: rest.settings.showPricesToCustomer !== false,
        brandColor: rest.settings.brandColor || '#ea580c',
      };
    }

    // 2. Resolve Table Number & Status
    let { tableNumber } = parseTableNumber(token);
    let isOccupied = false;

    if (token) {
      const table = await dbGetTableByToken(token);
      if (table) {
        tableNumber = table.table_number.toLowerCase().startsWith('table')
          ? table.table_number
          : `Table ${table.table_number}`;
        isOccupied = Boolean(table.is_occupied);
      }
    }

    // 3. Fetch categories and menu items from Supabase
    const categories = await dbGetCategories(restId);
    const items = await dbGetMenuItems(restId);

    let menuCategories: any[] = [];

    if (categories.length > 0) {
      const assignedItemIds = new Set<string>();

      menuCategories = categories.map((cat) => {
        const catItems = items.filter((it) => it.category_id === cat.id);
        catItems.forEach((it) => assignedItemIds.add(it.id));
        return {
          id: cat.id,
          name: cat.name,
          displayOrder: cat.display_order ?? 0,
          items: catItems.map((it) => ({
            id: it.id,
            name: it.name,
            description: it.description || null,
            price: it.price,
            displayOrder: it.display_order ?? 0,
            isAvailable: it.is_available !== false,
            isVeg: Boolean(it.is_veg),
            imageUrl: it.image_url || null,
          })),
        };
      });

      // Capture any orphaned/uncategorized dishes in first category so no dishes are lost
      const orphaned = items.filter((it) => !assignedItemIds.has(it.id));
      if (orphaned.length > 0 && menuCategories.length > 0) {
        menuCategories[0].items.push(
          ...orphaned.map((it) => ({
            id: it.id,
            name: it.name,
            description: it.description || null,
            price: it.price,
            displayOrder: it.display_order ?? 0,
            isAvailable: it.is_available !== false,
            isVeg: Boolean(it.is_veg),
            imageUrl: it.image_url || null,
          }))
        );
      }

      // Filter out completely empty categories if other categories have items
      const hasAnyItems = menuCategories.some((c) => c.items.length > 0);
      if (hasAnyItems) {
        menuCategories = menuCategories.filter((c) => c.items.length > 0);
      }
    }

    return NextResponse.json(
      {
        status: 'success',
        data: {
          restaurant: {
            name: restaurantName,
            slug: rest?.slug || slug,
            settings,
          },
          table: {
            tableNumber,
            capacity: 4,
            isOccupied,
          },
          menu: menuCategories,
        },
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
          Pragma: 'no-cache',
          Expires: '0',
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json(
      { status: 'error', message: err.message },
      {
        status: 500,
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  }
}
