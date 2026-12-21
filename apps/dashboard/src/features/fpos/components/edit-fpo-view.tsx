'use client';

import { useParams } from 'next/navigation';
import { PageHeader } from '@/shared/components/layout/page-header';
import { FpoForm } from './fpo-form';
import { fpoQueries } from '@/features/fpos/api/fpos.queries';
import { useSuspenseQuery } from '@tanstack/react-query';
import { QueryBoundary } from '@/shared/components/feedback/query-boundary';

export function EditFpoView() {
  return (
    <QueryBoundary>
      <EditFpoContent />
    </QueryBoundary>
  );
}

function EditFpoContent() {
  const { id } = useParams<{ id: string }>();
  const { data } = useSuspenseQuery(fpoQueries.detail(id));
  return (
    <>
      <PageHeader title={`Edit ${data.name}`} back={{ href: `/fpos/${id}`, label: data.code }} />
      <FpoForm mode="edit" fpo={data} />
    </>
  );
}
