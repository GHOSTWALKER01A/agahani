import { Suspense } from 'react';
import { PageSkeleton } from '@/shared/components/ui/skeletons';
import { InsightsBoard } from '@/features/insights/components/insights-board';

export default function InsightsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <InsightsBoard />
    </Suspense>
  );
}
