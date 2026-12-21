import { Suspense } from 'react';
import { PageSkeleton } from '@/shared/components/ui/skeletons';
import { FposBoard } from '@/features/fpos/components/fpos-board';

export default function FposPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <FposBoard />
    </Suspense>
  );
}
