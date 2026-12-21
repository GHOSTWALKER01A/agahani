import { Suspense } from 'react';
import { ProcurementBoard } from '@/features/procurement/components/procurement-board';

export default function ProcurementPage() {
  return (
    <Suspense>
      <ProcurementBoard />
    </Suspense>
  );
}
