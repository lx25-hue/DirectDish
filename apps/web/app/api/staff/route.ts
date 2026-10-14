import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

// In-memory / server state for demo environments
const staffStore = new Map<string, any[]>();

function getInitialStaff(restaurantId: string) {
  return [
    {
      id: `staff_owner_${restaurantId}`,
      name: 'Restaurant Owner',
      phone: '0000000000',
      role: 'OWNER',
      isActive: true,
      createdAt: new Date(Date.now() - 60 * 86400000).toISOString(),
    },
    {
      id: `staff_mgr_${restaurantId}`,
      name: 'Shift Manager',
      phone: '0000000001',
      role: 'MANAGER',
      isActive: true,
      createdAt: new Date(Date.now() - 40 * 86400000).toISOString(),
    },
    {
      id: `staff_wtr_${restaurantId}`,
      name: 'Floor Captain',
      phone: '0000000002',
      role: 'WAITER',
      isActive: true,
      createdAt: new Date(Date.now() - 20 * 86400000).toISOString(),
    },
    {
      id: `staff_kit_${restaurantId}`,
      name: 'Head Chef',
      phone: '0000000003',
      role: 'KITCHEN',
      isActive: true,
      createdAt: new Date(Date.now() - 15 * 86400000).toISOString(),
    },
  ];
}

export async function GET(req: NextRequest) {
  try {
    const restaurantId =
      req.nextUrl.searchParams.get('restaurantId') ||
      req.headers.get('x-restaurant-id') ||
      'default';

    if (!staffStore.has(restaurantId)) {
      staffStore.set(restaurantId, getInitialStaff(restaurantId));
    }

    return NextResponse.json({
      success: true,
      data: staffStore.get(restaurantId) || [],
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message, data: [] },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const restaurantId =
      req.nextUrl.searchParams.get('restaurantId') ||
      req.headers.get('x-restaurant-id') ||
      'default';

    const body = await req.json().catch(() => ({}));
    const { name, phone, role = 'WAITER', password = 'staff123' } = body;

    if (!name || !phone) {
      return NextResponse.json(
        { success: false, error: 'Name and phone are required' },
        { status: 400 }
      );
    }

    if (!staffStore.has(restaurantId)) {
      staffStore.set(restaurantId, getInitialStaff(restaurantId));
    }

    const currentList = staffStore.get(restaurantId) || [];
    const newMember = {
      id: `staff_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name,
      phone,
      role,
      password,
      isActive: true,
      createdAt: new Date().toISOString(),
    };

    currentList.push(newMember);
    staffStore.set(restaurantId, currentList);

    return NextResponse.json({
      success: true,
      data: newMember,
      message: 'Staff member added successfully',
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message },
      { status: 500 }
    );
  }
}
