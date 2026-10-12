import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(req: NextRequest) {
  try {
    const supabase = createAdminClient();
    const { identifier, password } = await req.json();

    if (!identifier || !password) {
      return NextResponse.json(
        { success: false, error: 'Phone/Email and Password are required' },
        { status: 400 }
      );
    }

    const cleanInput = identifier.trim();
    const cleanDigits = cleanInput.replace(/\D/g, '');

    // 1. Find profile by phone or email
    let profileQuery = supabase
      .from('profiles')
      .select('*, restaurants(*)');

    if (cleanInput.includes('@')) {
      profileQuery = profileQuery.eq('email', cleanInput);
    } else {
      profileQuery = profileQuery.or(`phone.eq.${cleanDigits},phone.eq.${cleanInput}`);
    }

    const { data: profiles, error: profileErr } = await profileQuery;

    if (profileErr || !profiles || profiles.length === 0) {
      // Fallback check: look directly in auth.users by email
      const targetEmail = cleanInput.includes('@')
        ? cleanInput
        : `${cleanDigits}@directdish.in`;

      const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({
        email: targetEmail,
        password,
      });

      if (authErr || !authData.user) {
        return NextResponse.json(
          { success: false, error: 'Invalid credentials. Please verify your phone/email and password.' },
          { status: 401 }
        );
      }

      const meta = authData.user.user_metadata || {};
      return NextResponse.json({
        success: true,
        token: authData.session?.access_token || `token_${authData.user.id}`,
        user: {
          id: authData.user.id,
          name: meta.name || 'Restaurant Staff',
          phone: meta.phone || cleanDigits,
          role: meta.role || 'OWNER',
          restaurantId: meta.restaurant_id || '',
          restaurantName: meta.restaurant_name || '',
        },
      });
    }

    const profile = profiles[0];

    // Try authenticating with Supabase Auth
    const authEmail = profile.email || `${cleanDigits}@directdish.in`;
    const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({
      email: authEmail,
      password,
    });

    if (authErr || !authData.user) {
      return NextResponse.json(
        { success: false, error: 'Invalid password. Please check your credentials.' },
        { status: 401 }
      );
    }

    const restaurant = profile.restaurants;
    if (profile.role !== 'SUPER_ADMIN' && restaurant && !restaurant.is_active) {
      return NextResponse.json(
        { success: false, error: 'This restaurant account has been temporarily disabled.' },
        { status: 403 }
      );
    }

    return NextResponse.json({
      success: true,
      token: authData.session?.access_token || `token_${profile.id}`,
      user: {
        id: profile.id,
        name: profile.name,
        phone: profile.phone || profile.email,
        role: profile.role,
        restaurantId: profile.restaurant_id,
        restaurantName: restaurant?.name || 'My Restaurant',
      },
    });
  } catch (err: any) {
    console.error('Login error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Login failed' },
      { status: 500 }
    );
  }
}
