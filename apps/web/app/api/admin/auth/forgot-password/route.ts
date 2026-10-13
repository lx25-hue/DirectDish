import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

// In-memory rate limiting tracker for reset password attempts
const resetAttempts = new Map<string, { count: number; lockedUntil: number }>();
const MAX_RESET_ATTEMPTS = 5;
const RESET_LOCKOUT_MS = 15 * 60 * 1000;

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown-ip';
    const now = Date.now();
    const tracker = resetAttempts.get(ip);

    if (tracker && tracker.lockedUntil > now) {
      const waitMinutes = Math.ceil((tracker.lockedUntil - now) / 60000);
      return NextResponse.json(
        {
          success: false,
          error: `Too many password reset attempts. Please wait ${waitMinutes} minute(s) before trying again.`,
        },
        { status: 429 }
      );
    }

    const supabase = createAdminClient();
    const { email, newPassword } = await req.json();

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
      const attempts = (tracker?.count || 0) + 1;
      const lockedUntil = attempts >= MAX_RESET_ATTEMPTS ? now + RESET_LOCKOUT_MS : 0;
      resetAttempts.set(ip, { count: attempts, lockedUntil });

      const remaining = Math.max(0, MAX_RESET_ATTEMPTS - attempts);
      return NextResponse.json(
        {
          success: false,
          error: remaining > 0
            ? `Invalid administrator credentials. (${remaining} attempt${remaining === 1 ? '' : 's'} remaining)`
            : 'Too many attempts. Locked out for 15 minutes.',
        },
        { status: 401 }
      );
    }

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
