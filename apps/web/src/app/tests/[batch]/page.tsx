import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLabReportByBatch } from '@/core/api/public-api';
import { BatchReportView } from '@/features/lab-reports/BatchReportView';

export const revalidate = 1800;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ batch: string }>;
}): Promise<Metadata> {
  const { batch } = await params;
  return {
    title: `Batch ${batch} lab report`,
    description: `NABL lab report and field-to-pack dates for Agahani batch ${batch}.`,
    robots: { index: false, follow: true },
  };
}

export default async function BatchReportPage({ params }: { params: Promise<{ batch: string }> }) {
  const { batch } = await params;
  const report = await getLabReportByBatch(batch);
  if (!report) notFound();
  return <BatchReportView report={report} />;
}
