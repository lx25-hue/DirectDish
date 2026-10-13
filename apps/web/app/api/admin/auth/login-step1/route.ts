import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

// In-memory brute force protection tracking failed attempts per IP
const loginAttempts = new Map<string, { count: number; lockedUntil: number }>();
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15-minute lockout

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown-ip';
    const now = Date.now();
    const tracker = loginAttempts.get(ip);

    if (tracker && tracker.lockedUntil > now) {
      const waitMinutes = Math.ceil((tracker.lockedUntil - now) / 60000);
      return NextResponse.json(
        {
          success: false,
          error: `Too many failed login attempts. This terminal is temporarily locked out. Please try again in ${waitMinutes} minute(s).`,
        },
        { status: 429 }
      );
    }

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
      // Record failed attempt
      const attempts = (tracker?.count || 0) + 1;
      const lockedUntil = attempts >= MAX_ATTEMPTS ? now + LOCKOUT_MS : 0;
      loginAttempts.set(ip, { count: attempts, lockedUntil });

      const remaining = Math.max(0, MAX_ATTEMPTS - attempts);
      return NextResponse.json(
        {
          success: false,
          error: remaining > 0
            ? `Invalid administrator credentials. (${remaining} attempt${remaining === 1 ? '' : 's'} remaining)`
            : 'Too many failed login attempts. Access is locked for 15 minutes.',
        },
        { status: 401 }
      );
    }

    // 2. Verify password with Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (authError || !authData.user) {
      // Record failed attempt
      const attempts = (tracker?.count || 0) + 1;
      const lockedUntil = attempts >= MAX_ATTEMPTS ? now + LOCKOUT_MS : 0;
      loginAttempts.set(ip, { count: attempts, lockedUntil });

      const remaining = Math.max(0, MAX_ATTEMPTS - attempts);
      return NextResponse.json(
        {
          success: false,
          error: remaining > 0
            ? `Invalid administrator credentials. (${remaining} attempt${remaining === 1 ? '' : 's'} remaining)`
            : 'Too many failed login attempts. Access is locked for 15 minutes.',
        },
        { status: 401 }
      );
    }

    // Login successful: reset tracker for this IP
    loginAttempts.delete(ip);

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
