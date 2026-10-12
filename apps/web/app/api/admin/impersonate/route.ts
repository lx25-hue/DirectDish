import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(req: NextRequest) {
  try {
    const supabase = createAdminClient();
    const { restaurantId } = await req.json();

    if (!restaurantId) {
      return NextResponse.json(
        { success: false, error: 'Restaurant ID is required' },
        { status: 400 }
      );
    }

    const { data: restaurant, error: restError } = await supabase
      .from('restaurants')
      .select('*')
      .eq('id', restaurantId)
      .single();

    if (restError || !restaurant) {
      return NextResponse.json(
        { success: false, error: 'Restaurant not found' },
        { status: 404 }
      );
    }

    // Get owner profile
    const { data: owner } = await supabase
      .from('profiles')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .eq('role', 'OWNER')
      .single();

    // Log the impersonation action for security audit
    await supabase.from('audit_logs').insert({
      action: 'IMPERSONATE_RESTAURANT',
      user_name: 'Super Admin',
      target_type: 'RESTAURANT',
      target_id: restaurantId,
      metadata: { restaurantName: restaurant.name },
    });

    return NextResponse.json({
      success: true,
      data: {
        token: `impersonated_${restaurantId}_${Date.now()}`,
        user: {
          id: owner?.id || `admin_acting_${restaurantId}`,
          name: `${restaurant.name} (Admin Mode)`,
          phone: owner?.phone || restaurant.phone,
          role: 'OWNER',
          restaurantId: restaurant.id,
          restaurantName: restaurant.name,
        },
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to impersonate restaurant' },
      { status: 500 }
    );
  }
}
