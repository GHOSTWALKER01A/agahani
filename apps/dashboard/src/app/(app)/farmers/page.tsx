import { Suspense } from 'react';
import { PageSkeleton } from '@/shared/components/ui/skeletons';
import { FarmersBoard } from '@/features/farmers/components/farmers-board';

export default function FarmersPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <FarmersBoard />
    </Suspense>
  );
}
