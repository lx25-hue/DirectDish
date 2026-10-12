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

    // Dispatch genuine OTP for recovery
    const { error: otpError } = await supabase.auth.signInWithOtp({
      email: cleanEmail,
    });

    if (otpError) {
      console.error('Error sending reset OTP:', otpError);
      return NextResponse.json(
        { success: false, error: `Failed to send reset code: ${otpError.message}` },
        { status: 500 }
      );
    }

    await supabase.from('audit_logs').insert({
      action: 'REQUEST_SUPER_ADMIN_PASSWORD_RESET',
      user_name: 'Super Admin',
      target_type: 'USER',
      target_id: profile.id,
      metadata: { email: cleanEmail },
    });

    return NextResponse.json({
      success: true,
      message: `A genuine 6-digit password reset OTP has been sent to ${cleanEmail}.`,
      email: cleanEmail,
    });
  } catch (err: any) {
    console.error('Forgot password error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to process password reset' },
      { status: 500 }
    );
  }
}
