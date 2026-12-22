import { Suspense } from 'react';
import { PageSkeleton } from '@/shared/components/ui/skeletons';
import { ResourcesBoard } from '@/features/resources/components/resources-board';

export default function ResourcesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ResourcesBoard />
    </Suspense>
  );
}
