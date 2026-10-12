import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = createAdminClient();
    const { newPassword } = await req.json();

    if (!newPassword || newPassword.length < 6) {
      return NextResponse.json(
        { success: false, error: 'Password must be at least 6 characters' },
        { status: 400 }
      );
    }

    // Find owner profile for this restaurant
    const { data: profile } = await supabase
      .from('profiles')
      .select('id, email, phone')
      .eq('restaurant_id', params.id)
      .eq('role', 'OWNER')
      .single();

    if (!profile) {
      return NextResponse.json(
        { success: false, error: 'Owner account not found for this restaurant' },
        { status: 404 }
      );
    }

    // Update password in Supabase Auth
    const { error: authError } = await supabase.auth.admin.updateUserById(
      profile.id,
      { password: newPassword }
    );

    if (authError) throw authError;

    await supabase.from('audit_logs').insert({
      action: 'RESET_OWNER_PASSWORD',
      user_name: 'Super Admin',
      target_type: 'USER',
      target_id: profile.id,
      metadata: { restaurantId: params.id },
    });

    return NextResponse.json({
      success: true,
      message: 'Password reset successfully',
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to reset password' },
      { status: 500 }
    );
  }
}
