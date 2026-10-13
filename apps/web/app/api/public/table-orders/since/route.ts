import { NextRequest, NextResponse } from 'next/server';
import { GET as getTableOrders } from '../route';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  return getTableOrders(req);
}
