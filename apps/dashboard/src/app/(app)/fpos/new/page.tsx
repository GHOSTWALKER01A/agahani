import type { Metadata } from 'next';
import { PageHeader } from '@/shared/components/layout/page-header';
import { FpoForm } from '@/features/fpos/components/fpo-form';

export const metadata: Metadata = { title: 'Register FPO' };

export default function NewFpoPage() {
  return (
    <>
      <PageHeader
        title="Register FPO"
        back={{ href: '/fpos', label: 'FPOs' }}
        description="Registration details, leadership, members, what they can supply and where the partnership stands."
      />
      <FpoForm mode="create" />
    </>
  );
}
