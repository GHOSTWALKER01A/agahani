'use client';

import { useParams } from 'next/navigation';
import { LoaderCircle } from 'lucide-react';
import { fullName } from '@agahani/shared';
import { PageHeader } from '@/shared/components/layout/page-header';
import { EmptyState } from '@/shared/components/ui/misc';
import { FarmerForm } from './farmer-form';
import { farmerQueries } from '@/features/farmers/api/farmers.queries';
import { useQuery } from '@tanstack/react-query';

export function EditFarmerView() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, error } = useQuery(farmerQueries.detail(id));
  if (isLoading)
    return (
      <LoaderCircle
        className="mx-auto mt-24 size-6 animate-spin text-ink-500"
        aria-label="Loading"
      />
    );
  if (error || !data)
    return <EmptyState title="This farmer could not be loaded" body={error?.message} />;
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
