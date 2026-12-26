import type { ReactNode } from 'react';
import { ContactProvider } from '@/features/contact/components/contact-provider';
import { AppShell } from '@/shared/components/layout/app-shell';

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell>
      <ContactProvider>{children}</ContactProvider>
    </AppShell>
  );
}
