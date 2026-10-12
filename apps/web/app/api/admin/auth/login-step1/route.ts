import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(req: NextRequest) {
  try {
    const supabase = createAdminClient();
    const { email, password } = await req.json();

    if (!email || !password) {
      return NextResponse.json(
        { success: false, error: 'Email and password are required' },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();

    // 1. Check that the email belongs to a Super Admin in profiles
    const { data: profile, error: profileErr } = await supabase
      .from('profiles')
      .select('id, email, name, role, is_active')
      .eq('email', cleanEmail)
      .eq('role', 'SUPER_ADMIN')
      .eq('is_active', true)
      .single();

    if (profileErr || !profile) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized. This email is not registered as Super Admin.' },
        { status: 401 }
      );
    }

    // 2. Verify password with Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (authError || !authData.user) {
      return NextResponse.json(
        { success: false, error: 'Incorrect password. Please verify and try again.' },
        { status: 401 }
      );
    }

    // 3. Password verified! Now dispatch genuine 2FA OTP to their Gmail inbox
    const { error: otpError } = await supabase.auth.signInWithOtp({
      email: cleanEmail,
    });

    if (otpError) {
      console.error('Error dispatching 2FA OTP to Gmail:', otpError);
      return NextResponse.json(
        { success: false, error: `Failed to dispatch OTP to ${cleanEmail}: ${otpError.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      require2fa: true,
      message: `Password verified! A genuine 6-digit security OTP was sent to ${cleanEmail}.`,
      email: cleanEmail,
    });
  } catch (err: any) {
    console.error('Super Admin login step 1 error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Authentication error' },
      { status: 500 }
    );
  }
}
