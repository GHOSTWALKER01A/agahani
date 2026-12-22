import { Suspense } from 'react';
import { BroadcastsWorkspace } from '@/features/broadcasts/components/broadcasts-workspace';

export default function BroadcastsPage() {
  return (
    <Suspense>
      <BroadcastsWorkspace />
    </Suspense>
  );
}
