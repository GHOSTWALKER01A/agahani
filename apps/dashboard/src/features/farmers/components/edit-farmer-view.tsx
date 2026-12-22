'use client';

import { useParams } from 'next/navigation';
import { fullName } from '@agahani/shared';
import { PageHeader } from '@/shared/components/layout/page-header';
import { FarmerForm } from './farmer-form';
import { farmerQueries } from '@/features/farmers/api/farmers.queries';
import { useSuspenseQuery } from '@tanstack/react-query';
import { QueryBoundary } from '@/shared/components/feedback/query-boundary';

export function EditFarmerView() {
  return (
    <QueryBoundary>
      <EditFarmerContent />
    </QueryBoundary>
  );
}

function EditFarmerContent() {
  const { id } = useParams<{ id: string }>();
  const { data } = useSuspenseQuery(farmerQueries.detail(id));
  return (
    <>
      <PageHeader
        title={`Edit ${fullName(data)}`}
        back={{ href: `/farmers/${id}`, label: data.code }}
      />
      <FarmerForm mode="edit" farmer={data} />
    </>
  );
}
