'use client';

import { useState, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { makeDashboardQueryClient } from '@/core/api/query-client';

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(() => makeDashboardQueryClient());
  return (
    <QueryClientProvider client={client}>
      {children}
      <Toaster
        position="top-right"
        toastOptions={{ style: { fontFamily: 'var(--font-mukta)', fontSize: 15 } }}
      />
    </QueryClientProvider>
  );
}
