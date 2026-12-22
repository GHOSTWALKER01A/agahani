import { Suspense } from 'react';
import { PageSkeleton } from '@/shared/components/ui/skeletons';
import { BroadcastsWorkspace } from '@/features/broadcasts/components/broadcasts-workspace';

export default function BroadcastsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BroadcastsWorkspace />
    </Suspense>
  );
}
