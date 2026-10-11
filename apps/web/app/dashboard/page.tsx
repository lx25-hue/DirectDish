'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { UtensilsCrossed } from 'lucide-react';

export default function DashboardIndexPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/dashboard/orders');
  }, [router]);

  return (
    <div className="min-h-[50vh] bg-background flex flex-col items-center justify-center text-muted-foreground gap-3">
      <div className="w-10 h-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center animate-pulse">
        <UtensilsCrossed className="w-5 h-5" />
      </div>
      <p className="text-xs font-bold text-foreground">Loading terminal...</p>
    </div>
  );
}
