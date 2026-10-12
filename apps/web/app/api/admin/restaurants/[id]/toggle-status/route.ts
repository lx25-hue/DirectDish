import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = createAdminClient();
    const { isActive } = await req.json();

    const { data, error } = await supabase
      .from('restaurants')
      .update({ is_active: isActive, updated_at: new Date().toISOString() })
      .eq('id', params.id)
      .select()
      .single();

    if (error) throw error;

    await supabase.from('audit_logs').insert({
      action: 'TOGGLE_RESTAURANT_STATUS',
      user_name: 'Super Admin',
      target_type: 'RESTAURANT',
      target_id: params.id,
      metadata: { isActive },
    });

    return NextResponse.json({ success: true, data });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to toggle status' },
      { status: 500 }
    );
  }
}
