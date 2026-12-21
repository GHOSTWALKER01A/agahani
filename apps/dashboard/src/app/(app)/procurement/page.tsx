import { Suspense } from 'react';
import { PageSkeleton } from '@/shared/components/ui/skeletons';
import { ProcurementBoard } from '@/features/procurement/components/procurement-board';

export default function ProcurementPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProcurementBoard />
    </Suspense>
  );
}
