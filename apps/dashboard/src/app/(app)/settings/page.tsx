import { Suspense } from 'react';
import { SettingsManager } from '@/features/settings/components/settings-manager';

export default function SettingsPage() {
  return (
    <Suspense>
      <SettingsManager />
    </Suspense>
  );
}
