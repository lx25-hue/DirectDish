import { NextRequest, NextResponse } from 'next/server';

export async function GET(
  req: NextRequest,
  { params }: { params: { slug: string } }
) {
  const { slug } = params;
  const brandName = slug
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  const searchParams = req.nextUrl.searchParams;
  const themeColor = searchParams.get('color') || '#ea580c';
  const name = searchParams.get('name') || `${brandName} - DirectDish`;

  const manifest = {
    name: name,
    short_name: brandName,
    description: `Order food at ${brandName} directly from your table`,
    start_url: `/r/${slug}`,
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: themeColor,
    icons: [
      {
        src: '/favicon.ico',
        sizes: 'any',
        type: 'image/x-icon',
      },
    ],
  };

  return NextResponse.json(manifest, {
    headers: {
      'Content-Type': 'application/manifest+json',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
