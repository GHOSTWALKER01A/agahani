import { Suspense } from 'react';
import { InsightsBoard } from '@/features/insights/components/insights-board';

export default function InsightsPage() {
  return (
    <Suspense>
      <InsightsBoard />
    </Suspense>
  );
}
