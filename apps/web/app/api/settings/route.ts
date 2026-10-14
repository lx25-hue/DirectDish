import { NextRequest, NextResponse } from 'next/server';
import {
  dbGetRestaurantById,
  dbGetRestaurantBySlug,
  dbResolveRestaurantId,
  dbUpdateRestaurantSettings,
} from '@/lib/supabase-db';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  try {
    const restaurantId =
      req.nextUrl.searchParams.get('restaurantId') || req.headers.get('x-restaurant-id');
    const restaurantSlug =
      req.nextUrl.searchParams.get('slug') || req.headers.get('x-restaurant-slug');

    const targetId = await dbResolveRestaurantId(restaurantId, restaurantSlug);
    const rest = await dbGetRestaurantById(targetId);

    const settingsData = {
      acceptingOrders: rest?.settings?.acceptingOrders ?? true,
      autoAccept: rest?.settings?.autoAccept ?? false,
      taxPercent: rest?.settings?.taxPercent ?? 5,
      showPricesToCustomer: rest?.settings?.showPricesToCustomer ?? true,
      logoUrl: rest?.settings?.logoUrl ?? null,
      brandColor: rest?.settings?.brandColor ?? '#EA580C',
      restaurantName: rest?.name || rest?.settings?.restaurantName || 'Bella Italia Trattoria',
    };

    return NextResponse.json(
      { success: true, data: settingsData },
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
      {
        success: true,
        data: {
          acceptingOrders: true,
          autoAccept: false,
          taxPercent: 5,
          showPricesToCustomer: true,
          logoUrl: null,
          brandColor: '#EA580C',
          restaurantName: 'Bella Italia Trattoria',
        },
      },
      { status: 200 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const restaurantId =
      req.nextUrl.searchParams.get('restaurantId') || req.headers.get('x-restaurant-id');
    const restaurantSlug =
      req.nextUrl.searchParams.get('slug') || req.headers.get('x-restaurant-slug');

    const body = await req.json().catch(() => ({}));

    const targetId = await dbResolveRestaurantId(restaurantId, restaurantSlug);
    const updated = await dbUpdateRestaurantSettings(targetId, body);

    const mergedSettings = {
      acceptingOrders: updated?.settings?.acceptingOrders ?? body.acceptingOrders ?? true,
      autoAccept: updated?.settings?.autoAccept ?? body.autoAccept ?? false,
      taxPercent: updated?.settings?.taxPercent ?? body.taxPercent ?? 5,
      showPricesToCustomer: updated?.settings?.showPricesToCustomer ?? body.showPricesToCustomer ?? true,
      logoUrl: updated?.settings?.logoUrl ?? body.logoUrl ?? null,
      brandColor: updated?.settings?.brandColor ?? body.brandColor ?? '#EA580C',
      restaurantName: updated?.name || body.restaurantName || updated?.settings?.restaurantName || 'Bella Italia Trattoria',
    };

    return NextResponse.json({
      success: true,
      data: mergedSettings,
      message: 'Restaurant settings updated successfully',
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: err.message || 'Failed to update settings',
      },
      { status: 500 }
    );
  }
}
