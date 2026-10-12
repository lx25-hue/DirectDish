import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const supabase = createAdminClient();
    const { newLoginId, newPassword, ownerName } = await req.json();

    if (!newLoginId && !newPassword && !ownerName) {
      return NextResponse.json(
        { success: false, error: 'Provide a new Login ID, Password, or Name to update' },
        { status: 400 }
      );
    }

    if (newPassword && newPassword.length < 6) {
      return NextResponse.json(
        { success: false, error: 'Password must be at least 6 characters' },
        { status: 400 }
      );
    }

    // 1. Fetch restaurant
    const { data: restaurant, error: restError } = await supabase
      .from('restaurants')
      .select('*')
      .eq('id', params.id)
      .single();

    if (restError || !restaurant) {
      return NextResponse.json(
        { success: false, error: 'Restaurant not found' },
        { status: 404 }
      );
    }

    // 2. Fetch owner profile
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('restaurant_id', params.id)
      .eq('role', 'OWNER')
      .single();

    const cleanInput = (newLoginId || '').trim();
    const isEmail = cleanInput.includes('@');
    const cleanDigits = cleanInput.replace(/\D/g, '');
    const userEmail = isEmail
      ? cleanInput
      : cleanDigits
      ? `${cleanDigits}@directdish.in`
      : profile?.email || `${restaurant.slug}-owner@directdish.in`;

    let finalOwnerId = profile?.id;

    if (!profile) {
      // Create owner account if not yet provisioned
      const { data: newUser, error: createError } = await supabase.auth.admin.createUser({
        email: userEmail,
        password: newPassword || 'Owner@123456',
        email_confirm: true,
        user_metadata: {
          name: ownerName || `${restaurant.name} Owner`,
          phone: cleanDigits || restaurant.phone,
          role: 'OWNER',
          restaurant_id: restaurant.id,
          restaurant_name: restaurant.name,
        },
      });

      if (createError) throw createError;
      if (newUser?.user) {
        finalOwnerId = newUser.user.id;
        await supabase.from('profiles').insert({
          id: newUser.user.id,
          restaurant_id: restaurant.id,
          name: ownerName || `${restaurant.name} Owner`,
          phone: cleanDigits || restaurant.phone,
          email: userEmail,
          role: 'OWNER',
          is_active: true,
        });
      }
    } else {
      // Update existing owner profile & auth
      const authUpdates: any = {};
      if (newPassword) authUpdates.password = newPassword;
      if (cleanInput) authUpdates.email = userEmail;
      if (ownerName) {
        authUpdates.user_metadata = {
          ...(profile.metadata || {}),
          name: ownerName,
          phone: cleanDigits || profile.phone,
        };
      }

      if (Object.keys(authUpdates).length > 0) {
        const { error: authError } = await supabase.auth.admin.updateUserById(
          profile.id,
          authUpdates
        );
        if (authError) throw authError;
      }

      const profileUpdates: any = {};
      if (ownerName) profileUpdates.name = ownerName;
      if (cleanInput) {
        if (isEmail) profileUpdates.email = cleanInput;
        else {
          profileUpdates.phone = cleanDigits;
          profileUpdates.email = userEmail;
        }
      }

      if (Object.keys(profileUpdates).length > 0) {
        await supabase
          .from('profiles')
          .update(profileUpdates)
          .eq('id', profile.id);
      }
    }

    // 3. Update restaurant settings with visible ownerPassword and phone
    const updatedSettings = {
      ...(restaurant.settings || {}),
      ...(newPassword ? { ownerPassword: newPassword } : {}),
    };

    const restaurantUpdates: any = { settings: updatedSettings };
    if (cleanDigits) restaurantUpdates.phone = cleanDigits;

    await supabase
      .from('restaurants')
      .update(restaurantUpdates)
      .eq('id', params.id);

    // 4. Audit Log
    await supabase.from('audit_logs').insert({
      action: 'UPDATE_OWNER_CREDENTIALS',
      user_name: 'Super Admin',
      target_type: 'RESTAURANT',
      target_id: params.id,
      metadata: {
        restaurantName: restaurant.name,
        updatedLoginId: cleanInput || undefined,
        hasPasswordChanged: Boolean(newPassword),
        updatedName: ownerName || undefined,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Owner credentials updated successfully',
      owner: {
        id: finalOwnerId,
        name: ownerName || profile?.name || `${restaurant.name} Owner`,
        phone: cleanDigits || profile?.phone || restaurant.phone,
        email: userEmail,
        password: newPassword || restaurant.settings?.ownerPassword || 'Owner@123456',
      },
    });
  } catch (err: any) {
    console.error('Error updating restaurant owner credentials:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to update credentials' },
      { status: 500 }
    );
  }
}
