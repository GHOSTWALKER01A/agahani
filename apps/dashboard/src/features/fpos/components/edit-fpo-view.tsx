'use client';

import { useParams } from 'next/navigation';
import { LoaderCircle } from 'lucide-react';
import type { FpoDetail } from '@agahani/shared';
import { PageHeader } from '@/shared/components/layout/page-header';
import { EmptyState } from '@/shared/components/ui/misc';
import { useApi } from '@/core/api/queries';
import { FpoForm } from './fpo-form';

export function EditFpoView() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, error } = useApi<FpoDetail>(['fpo', id], `/fpos/${id}`);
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
