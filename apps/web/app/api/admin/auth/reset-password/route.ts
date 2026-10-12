import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(req: NextRequest) {
  try {
    const supabase = createAdminClient();
    const { email, otp, newPassword } = await req.json();

    if (!email || !otp || !newPassword) {
      return NextResponse.json(
        { success: false, error: 'Email, OTP, and new password are required' },
        { status: 400 }
      );
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { success: false, error: 'Password must be at least 6 characters' },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = otp.trim();

    // Verify OTP with Supabase
    const { data: verifyData, error: verifyError } = await supabase.auth.verifyOtp({
      email: cleanEmail,
      token: cleanOtp,
      type: 'email',
    });

    if (verifyError || !verifyData.user) {
      return NextResponse.json(
        { success: false, error: 'Invalid or expired OTP code. Please check your Gmail inbox.' },
        { status: 401 }
      );
    }

    // Verify that the user is SUPER_ADMIN
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', verifyData.user.id)
      .eq('role', 'SUPER_ADMIN')
      .single();

    if (!profile) {
      return NextResponse.json(
        { success: false, error: 'Account does not have Super Admin permissions.' },
        { status: 403 }
      );
    }

    // Update password in Supabase Auth
    const { error: updateError } = await supabase.auth.admin.updateUserById(
      verifyData.user.id,
      { password: newPassword }
    );

    if (updateError) throw updateError;

    // Log the password change in audit_logs
    await supabase.from('audit_logs').insert({
      action: 'RESET_SUPER_ADMIN_PASSWORD',
      user_name: profile.name || 'Super Admin',
      target_type: 'USER',
      target_id: profile.id,
      metadata: { email: cleanEmail },
    });

    return NextResponse.json({
      success: true,
      message: 'Password reset successfully! You can now log in with your new password.',
    });
  } catch (err: any) {
    console.error('Super Admin reset password error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to reset password' },
      { status: 500 }
    );
  }
}
