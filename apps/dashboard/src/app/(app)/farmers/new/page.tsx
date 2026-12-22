import type { Metadata } from 'next';
import { PageHeader } from '@/shared/components/layout/page-header';
import { FarmerForm } from '@/features/farmers/components/farmer-form';

export const metadata: Metadata = { title: 'Add farmer' };

export default function NewFarmerPage() {
  return (
    <>
      <PageHeader
        title="Add farmer"
        back={{ href: '/farmers', label: 'Farmers' }}
        description="Six short steps. Your progress is saved on this device as you type, so you can finish later if the signal drops."
      />
      <FarmerForm mode="create" />
    </>
  );
}
