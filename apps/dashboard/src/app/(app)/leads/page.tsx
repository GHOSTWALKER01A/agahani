import { Suspense } from 'react';
import { PageSkeleton } from '@/shared/components/ui/skeletons';
import { LeadsWorkspace } from '@/features/leads/components/leads-workspace';

export default function LeadsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LeadsWorkspace />
    </Suspense>
  );
}
