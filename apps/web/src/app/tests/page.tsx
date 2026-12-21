import type { Metadata } from 'next';
import { getAllLabReports } from '@/core/api/public-api';
import { TestsHub } from '@/features/lab-reports/TestsHub';

export const metadata: Metadata = {
  title: 'Batch lab reports (/tests)',
  description:
    'Search Agahani batch codes to read NABL-accredited FSSAI test results, including held-back batches.',
};

export const revalidate = 1800;

export default async function TestsPage() {
  const reports = await getAllLabReports();
  return <TestsHub reports={reports} />;
}
