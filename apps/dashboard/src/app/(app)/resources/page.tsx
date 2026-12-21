import { Suspense } from 'react';
import { ResourcesBoard } from '@/features/resources/components/resources-board';

export default function ResourcesPage() {
  return (
    <Suspense>
      <ResourcesBoard />
    </Suspense>
  );
}
