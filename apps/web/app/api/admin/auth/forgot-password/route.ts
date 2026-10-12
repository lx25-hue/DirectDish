import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(req: NextRequest) {
  try {
    const supabase = createAdminClient();
    const { email } = await req.json();

    if (!email || !email.includes('@')) {
      return NextResponse.json(
        { success: false, error: 'A valid email address is required' },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();

    // Verify email belongs to a Super Admin in profiles
    const { data: profile } = await supabase
      .from('profiles')
      .select('id, email, role')
      .eq('email', cleanEmail)
      .eq('role', 'SUPER_ADMIN')
      .eq('is_active', true)
      .single();

    if (!profile) {
      return NextResponse.json(
        { success: false, error: 'No Super Admin account found with this email address.' },
        { status: 404 }
      );
    }

    const { newPassword } = await req.json();

    if (!newPassword || newPassword.length < 6) {
      return NextResponse.json(
        { success: false, error: 'New password must be at least 6 characters' },
        { status: 400 }
      );
    }

    // Update password directly using Supabase Auth admin client
    const { error: updateError } = await supabase.auth.admin.updateUserById(
      profile.id,
      { password: newPassword }
    );

    if (updateError) {
      console.error('Error updating admin password:', updateError);
      return NextResponse.json(
        { success: false, error: `Failed to update password: ${updateError.message}` },
        { status: 500 }
      );
    }

    await supabase.from('audit_logs').insert({
      action: 'RESET_SUPER_ADMIN_PASSWORD',
      user_name: 'Super Admin',
      target_type: 'USER',
      target_id: profile.id,
      metadata: { email: cleanEmail },
    });

    return NextResponse.json({
      success: true,
      message: 'Super Admin password has been updated successfully. You can now sign in.',
    });
  } catch (err: any) {
    console.error('Password reset error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to update password' },
      { status: 500 }
    );
  }
}
