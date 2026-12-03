'use client';

import { PropsWithChildren } from 'react';
import { AppShell } from '@/components/AppShell';
import { Toast } from '@/components/Toast';
import { TrainingSessionSheet } from '@/components/TrainingSessionSheet';
import { useProtectedRoute } from '@/lib/useProtectedRoute';
import { TelaAbertura } from '@/components/brand';

export default function AppLayout({ children }: PropsWithChildren) {
  const { pronto } = useProtectedRoute();

  if (!pronto) {
    return <TelaAbertura />;
  }

  return (
    <AppShell>
      {children}
      <TrainingSessionSheet />
      <Toast />
    </AppShell>
  );
}
