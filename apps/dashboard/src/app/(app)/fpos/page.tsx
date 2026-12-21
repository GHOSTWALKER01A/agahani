import { Suspense } from 'react';
import { FposBoard } from '@/features/fpos/components/fpos-board';

export default function FposPage() {
  return (
    <Suspense>
      <FposBoard />
    </Suspense>
  );
}
