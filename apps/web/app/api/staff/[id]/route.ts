import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const staffId = params.id;
    return NextResponse.json({
      success: true,
      message: `Staff ${staffId} updated successfully`,
      data: { id: staffId },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const staffId = params.id;
    return NextResponse.json({
      success: true,
      message: `Staff ${staffId} deleted successfully`,
      data: { id: staffId },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message },
      { status: 500 }
    );
  }
}
