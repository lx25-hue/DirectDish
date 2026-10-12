import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(req: NextRequest) {
  try {
    const supabase = createAdminClient();
    const { email, otp } = await req.json();

    if (!email || !otp) {
      return NextResponse.json(
        { success: false, error: 'Email and OTP code are required' },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = otp.trim();

    // Verify OTP with Supabase Auth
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

    // Verify that the user is indeed SUPER_ADMIN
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

    // Generate secure admin token
    const adminToken = verifyData.session?.access_token || `admin_${profile.id}_${Date.now()}`;

    // Log the successful 2FA authentication in audit_logs
    await supabase.from('audit_logs').insert({
      action: 'SUPER_ADMIN_2FA_VERIFIED',
      user_name: profile.name || 'Super Admin',
      target_type: 'USER',
      target_id: profile.id,
      metadata: { email: cleanEmail },
    });

    return NextResponse.json({
      success: true,
      message: '2FA authentication successful. Access granted.',
      token: adminToken,
      user: {
        id: profile.id,
        name: profile.name,
        email: cleanEmail,
        role: 'SUPER_ADMIN',
      },
    });
  } catch (err: any) {
    console.error('Super Admin 2FA verification error:', err);
    return NextResponse.json(
      { success: false, error: err.message || '2FA verification failed' },
      { status: 500 }
    );
  }
}
