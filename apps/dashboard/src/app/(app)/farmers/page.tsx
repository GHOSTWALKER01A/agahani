import { Suspense } from 'react';
import { FarmersBoard } from '@/features/farmers/components/farmers-board';

export default function FarmersPage() {
  return (
    <Suspense>
      <FarmersBoard />
    </Suspense>
  );
}
