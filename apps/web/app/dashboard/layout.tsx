'use client';

import React, { ReactNode } from 'react';
import { AuthProvider } from '@/lib/auth';
import { StaffAppShell } from '@/components/dashboard/StaffAppShell';

export default function DashboardRootLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <StaffAppShell>{children}</StaffAppShell>
    </AuthProvider>
  );
}
