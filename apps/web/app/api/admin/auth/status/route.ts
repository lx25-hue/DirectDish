import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function GET(req: NextRequest) {
  try {
    const supabase = createAdminClient();

    // Check if any SUPER_ADMIN account exists in profiles
    const { data: superAdmins, error } = await supabase
      .from('profiles')
      .select('id, email, name, is_active')
      .eq('role', 'SUPER_ADMIN')
      .eq('is_active', true);

    if (error) {
      console.error('Error checking super admin status:', error);
      return NextResponse.json({ success: true, configured: false });
    }

    const configured = Boolean(superAdmins && superAdmins.length > 0);
    const adminEmail = configured && superAdmins[0].email ? superAdmins[0].email : null;

    return NextResponse.json({
      success: true,
      configured,
      adminEmail,
    });
  } catch (err: any) {
    console.error('Super Admin status check error:', err);
    return NextResponse.json({ success: true, configured: false });
  }
}
