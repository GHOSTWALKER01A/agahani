'use client';

import { useParams } from 'next/navigation';
import { LoaderCircle } from 'lucide-react';
import { PageHeader } from '@/shared/components/layout/page-header';
import { EmptyState } from '@/shared/components/ui/misc';
import { FpoForm } from './fpo-form';
import { fpoQueries } from '@/features/fpos/api/fpos.queries';
import { useQuery } from '@tanstack/react-query';

export function EditFpoView() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, error } = useQuery(fpoQueries.detail(id));
  if (isLoading)
    return (
      <LoaderCircle
        className="mx-auto mt-24 size-6 animate-spin text-ink-500"
        aria-label="Loading"
      />
    );
  if (error || !data)
    return <EmptyState title="This FPO could not be loaded" body={error?.message} />;
  return (
    <>
      <PageHeader title={`Edit ${data.name}`} back={{ href: `/fpos/${id}`, label: data.code }} />
      <FpoForm mode="edit" fpo={data} />
    </>
  );
}
