import { Suspense } from 'react';
import { LeadsWorkspace } from '@/features/leads/components/leads-workspace';

export default function LeadsPage() {
  return (
    <Suspense>
      <LeadsWorkspace />
    </Suspense>
  );
}
