import { Suspense } from 'react';
import { PageSkeleton } from '@/shared/components/ui/skeletons';
import { SettingsManager } from '@/features/settings/components/settings-manager';

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SettingsManager />
    </Suspense>
  );
}
