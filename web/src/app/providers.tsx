'use client';

import { PropsWithChildren, useEffect } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';
import { useAuthStore } from '@/store/authStore';
import { instalarRelatorioDeErros } from '@/lib/relatarErro';

export function Providers({ children }: PropsWithChildren) {
  const hydrate = useAuthStore((s) => s.hydrate);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => instalarRelatorioDeErros(), []);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
