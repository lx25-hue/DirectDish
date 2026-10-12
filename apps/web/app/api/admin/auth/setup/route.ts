import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(req: NextRequest) {
  try {
    const supabase = createAdminClient();
    const { email, password, name } = await req.json();

    if (!email || !email.includes('@')) {
      return NextResponse.json(
        { success: false, error: 'A valid email address is required' },
        { status: 400 }
      );
    }

    if (!password || password.length < 6) {
      return NextResponse.json(
        { success: false, error: 'Password must be at least 6 characters' },
        { status: 400 }
      );
    }

    // Check if a super admin is already configured
    const { data: existingAdmins } = await supabase
      .from('profiles')
      .select('id, email')
      .eq('role', 'SUPER_ADMIN')
      .eq('is_active', true);

    if (existingAdmins && existingAdmins.length > 0) {
      return NextResponse.json(
        { success: false, error: 'Super Admin is already configured. Please sign in with your credentials.' },
        { status: 400 }
      );
    }

    // Check if user already exists in auth.users
    const { data: listData } = await supabase.auth.admin.listUsers();
    const existingAuthUser = listData?.users?.find(
      (u) => u.email?.toLowerCase() === email.toLowerCase()
    );

    let authUserId: string;

    if (existingAuthUser) {
      authUserId = existingAuthUser.id;
      // Update password
      await supabase.auth.admin.updateUserById(authUserId, {
        password,
        email_confirm: true,
        user_metadata: { role: 'SUPER_ADMIN', name: name || 'Super Admin' },
      });
    } else {
      const { data: newUser, error: createErr } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { role: 'SUPER_ADMIN', name: name || 'Super Admin' },
      });

      if (createErr || !newUser.user) {
        throw new Error(createErr?.message || 'Failed to create Super Admin user in Auth');
      }
      authUserId = newUser.user.id;
    }

    // Insert or update profiles
    const { error: profileErr } = await supabase
      .from('profiles')
      .upsert({
        id: authUserId,
        email: email.toLowerCase(),
        name: name || 'Super Admin',
        role: 'SUPER_ADMIN',
        is_active: true,
      });

    if (profileErr) throw profileErr;

    // Log the setup in audit logs
    await supabase.from('audit_logs').insert({
      action: 'SETUP_SUPER_ADMIN',
      user_name: name || 'Super Admin',
      target_type: 'USER',
      target_id: authUserId,
      metadata: { email: email.toLowerCase() },
    });

    const adminToken = `admin_${authUserId}_${Date.now()}`;

    return NextResponse.json({
      success: true,
      require2fa: false,
      message: 'Super Admin account created and registered successfully.',
      token: adminToken,
      user: {
        id: authUserId,
        name: name || 'Super Admin',
        email: email.toLowerCase(),
        role: 'SUPER_ADMIN',
      },
    });
  } catch (err: any) {
    console.error('Super Admin setup error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to set up Super Admin' },
      { status: 500 }
    );
  }
}
