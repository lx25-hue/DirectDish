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

    // 3. Password verified! Grant Super Admin access immediately without OTP blockage
    const adminToken = authData.session?.access_token || `admin_${profile.id}_${Date.now()}`;

    // Log the sign in
    await supabase.from('audit_logs').insert({
      action: 'SUPER_ADMIN_LOGIN',
      user_name: profile.name || 'Super Admin',
      target_type: 'USER',
      target_id: profile.id,
      metadata: { email: cleanEmail },
    });

    return NextResponse.json({
      success: true,
      require2fa: false,
      message: 'Authentication successful. Access granted.',
      token: adminToken,
      user: {
        id: profile.id,
        name: profile.name,
        email: cleanEmail,
        role: 'SUPER_ADMIN',
      },
    });
  } catch (err: any) {
    console.error('Super Admin login error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Authentication error' },
      { status: 500 }
    );
  }
}
